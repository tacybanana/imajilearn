package ai

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"time"
)

// Endpoint is one text service that speaks the OpenAI chat or responses protocol.
type Endpoint struct {
	BaseURL string
	Key     string
	Model   string
	// Responses picks the newer protocol of the two.
	Responses bool
	// TokenField is the name this service uses for the answer limit in the chat protocol.
	TokenField string
	MaxTokens  int
	Effort     string
	Timeout    time.Duration
}

// Writers asks the first endpoint of a feature, and the next one when the first cannot answer.
type Writers struct {
	// For returns the endpoints of a feature, best first.
	For func(feature string) []Endpoint
}

func (w Writers) Write(ctx context.Context, r Request) (out json.RawMessage, used []Usage, err error) {
	err = &Error{Code: Off}
	for _, e := range w.For(r.Feature) {
		var usage Usage
		out, usage, err = e.write(ctx, r)
		used = append(used, usage)
		if err == nil || ctx.Err() != nil || CodeOf(err) == Refused {
			return out, used, err
		}
	}
	return nil, used, err
}

type message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

func (e Endpoint) write(ctx context.Context, r Request) (json.RawMessage, Usage, error) {
	usage := Usage{Model: e.Model}
	if u, err := url.Parse(e.BaseURL); err == nil {
		usage.Provider = u.Hostname()
	}
	data, err := json.Marshal(r.Data)
	if err != nil {
		return nil, usage, err
	}
	messages := []message{{Role: "system", Content: r.System}, {Role: "user", Content: string(data)}}
	path, body := "chat/completions", map[string]any{"model": e.Model, "messages": messages, e.TokenField: e.MaxTokens, "stream": false, "response_format": map[string]any{"type": "json_object"}}
	if e.Effort != "" {
		body["reasoning_effort"] = e.Effort
	}
	if e.Responses {
		path, body = "responses", map[string]any{"model": e.Model, "input": messages, "max_output_tokens": e.MaxTokens, "stream": false, "text": map[string]any{"format": map[string]any{"type": "json_object"}}}
		if e.Effort != "" {
			body["reasoning"] = map[string]any{"effort": e.Effort}
		}
	}
	ctx, cancel := context.WithTimeout(ctx, e.Timeout)
	defer cancel()
	status, raw, err := exchange(ctx, http.MethodPost, e.BaseURL+path, map[string]string{"Authorization": "Bearer " + e.Key}, body, answerLimit)
	if err != nil {
		return nil, usage, err
	}
	if err := refusal(status); err != nil {
		return nil, usage, err
	}
	text, tokens, err := e.read(raw)
	usage.Tokens = tokens
	if err != nil {
		return nil, usage, err
	}
	var object map[string]json.RawMessage
	if json.Unmarshal([]byte(text), &object) != nil || object == nil {
		return nil, usage, &Error{Code: Invalid}
	}
	return json.RawMessage(text), usage, nil
}

func (e Endpoint) read(raw []byte) (text string, tokens *int, err error) {
	invalid := &Error{Code: Invalid}
	if !e.Responses {
		var v struct {
			Usage *struct {
				TotalTokens *int `json:"total_tokens"`
			}
			Choices []struct {
				FinishReason string `json:"finish_reason"`
				Message      struct{ Content, Refusal string }
			}
		}
		if json.Unmarshal(raw, &v) != nil {
			return "", nil, invalid
		}
		if v.Usage != nil {
			tokens = v.Usage.TotalTokens
		}
		if len(v.Choices) != 1 {
			return "", tokens, invalid
		}
		switch c := v.Choices[0]; {
		case c.Message.Refusal != "", c.FinishReason == "content_filter":
			return "", tokens, &Error{Code: Refused}
		case c.FinishReason == "length":
			return "", tokens, &Error{Code: TooLong}
		default:
			return c.Message.Content, tokens, nil
		}
	}
	var v struct {
		Status string
		// Some gateways answer 200 and report the failure here.
		Code  int
		Usage *struct {
			TotalTokens *int `json:"total_tokens"`
		}
		Output []struct {
			Content []struct{ Type, Text string }
		}
	}
	if json.Unmarshal(raw, &v) != nil {
		return "", nil, invalid
	}
	if v.Usage != nil {
		tokens = v.Usage.TotalTokens
	}
	if err := refusal(v.Code); err != nil {
		return "", tokens, err
	}
	if v.Status == "incomplete" {
		return "", tokens, &Error{Code: TooLong}
	}
	for _, item := range v.Output {
		for _, part := range item.Content {
			switch part.Type {
			case "refusal":
				return "", tokens, &Error{Code: Refused}
			case "output_text":
				text += part.Text
			}
		}
	}
	return text, tokens, nil
}
