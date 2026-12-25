package httpx

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"
)

const Prefix = "/api/v1"

func NewAPI(mux *http.ServeMux) huma.API {
	cfg := huma.DefaultConfig("ImajiLearn API", "1.0.0")
	cfg.CreateHooks = nil // The default hook adds a $schema property to every response.
	cfg.DocsPath, cfg.OpenAPIPath, cfg.SchemasPath = "", "", ""
	cfg.Transformers = []huma.Transformer{withRequestID}
	return humago.New(mux, cfg)
}

type Middleware = func(huma.Context, func(huma.Context))

// Op describes one operation. The guard is mandatory, so an open route has to say Public.
func Op(id, method, path, summary string, guard Middleware, more ...Middleware) huma.Operation {
	status := http.StatusOK
	if method == http.MethodDelete {
		status = http.StatusNoContent
	}
	return huma.Operation{
		OperationID:   id,
		Method:        method,
		Path:          Prefix + path,
		Summary:       summary,
		DefaultStatus: status,
		Middlewares:   append(huma.Middlewares{guard}, more...),
	}
}

func Public(ctx huma.Context, next func(huma.Context)) { next(ctx) }

// Reject ends a request from middleware with an API error.
func Reject(api huma.API, ctx huma.Context, err error) {
	_ = huma.WriteErr(api, ctx, statusOf(err), "", err)
}

func statusOf(err error) int {
	if e, ok := err.(*Error); ok {
		return e.status
	}
	return http.StatusInternalServerError
}

// Out wraps a response body.
type Out[T any] struct{ Body T }

func OK[T any](v T) *Out[T] { return &Out[T]{Body: v} }
