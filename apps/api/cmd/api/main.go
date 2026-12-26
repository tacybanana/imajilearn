// Command api serves the ImajiLearn HTTP API and its maintenance tasks.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
	"github.com/tacybanana/imajilearn/apps/api/internal/server"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, nil)))
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	command := "serve"
	if len(os.Args) > 1 {
		command = os.Args[1]
	}
	if err := run(ctx, command); err != nil {
		slog.Error("stopped", "command", command, "error", err)
		os.Exit(1)
	}
}

func run(parent context.Context, command string) error {
	ctx, stop := context.WithCancel(parent)
	defer stop()
	if command == "openapi" {
		out, err := server.Contract()
		if err != nil {
			return err
		}
		_, err = os.Stdout.Write(out)
		return err
	}
	cfg, err := config.FromEnv()
	if err != nil {
		return err
	}
	pool, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	var sender mail.Sender = mail.Local{Dir: cfg.MailDir}
	if cfg.ResendKey != "" {
		sender = mail.NewResend(cfg.ResendKey, cfg.MailFrom)
	}
	switch command {
	case "serve":
		s, err := server.New(cfg, server.Deps{Pool: pool, Mail: sender, AI: ai.FromConfig(cfg.AI)})
		if err != nil {
			return err
		}
		go pdf.Warm()
		var background sync.WaitGroup
		background.Go(func() { s.Studio.Run(ctx) })
		err = serve(ctx, cfg.Addr, s)
		stop()
		background.Wait()
		return err
	case "migrate":
		applied, err := db.Migrate(ctx, pool)
		slog.Info("migrations", "applied", applied)
		return err
	case "notices":
		// Nothing runs this on its own. Whoever schedules it decides that real emails go out.
		n, err := billing.SendNotices(ctx, pool, sender, cfg.GuruOrigin, cfg.SchoolOrigin, cfg.SimulatePayments)
		slog.Info("billing notices", "sent", n.Sent, "failed", n.Failed, "skipped", n.Skipped)
		return err
	case "sweep":
		s, err := server.New(cfg, server.Deps{Pool: pool, Mail: sender})
		if err != nil {
			return err
		}
		return s.Sweep(ctx)
	default:
		return fmt.Errorf("unknown command %q, use serve, migrate, notices, sweep or openapi", command)
	}
}

func serve(ctx context.Context, addr string, h http.Handler) error {
	// The write timeout leaves room for a song on a slow phone, and ends downloads that would keep a whole file in memory for good.
	srv := &http.Server{Addr: addr, Handler: h, ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 5 * time.Minute, WriteTimeout: 10 * time.Minute, IdleTimeout: 2 * time.Minute}
	done := make(chan error, 1)
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		done <- srv.Shutdown(shutdown)
	}()
	slog.Info("listening", "addr", addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return <-done
}
