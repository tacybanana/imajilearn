package httpx

import "github.com/danielgtaylor/huma/v2"

// Upload prepares an operation that receives files of up to limit bytes together. Files wait on disk while a request runs. The standard
// library only removes those of the request it created, and Huma works on a copy, so they are removed here, also after a refusal.
func Upload(op huma.Operation, limit int64) huma.Operation {
	op.MaxBodyBytes = limit + 1<<20
	op.Middlewares = append(op.Middlewares, func(ctx huma.Context, next func(huma.Context)) {
		next(ctx)
		if form, _ := ctx.GetMultipartForm(); form != nil {
			_ = form.RemoveAll()
		}
	})
	return op
}
