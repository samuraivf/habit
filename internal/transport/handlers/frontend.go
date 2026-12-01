package handlers

import (
	"crypto/rand"
	"fmt"
	"html/template"
	"io/fs"
	"log/slog"
	"net/http"
	"path"
	"slices"
	"strings"

	"github.com/samuraivf/habit/internal/transport/middleware"
)

func NewFrontend(files fs.FS) (http.Handler, error) {
	index, err := fs.ReadFile(files, "index.html")
	if err != nil {
		return nil, fmt.Errorf("read frontend index.html, run pnpm --dir web build: %w", err)
	}

	document, err := template.New("index").Parse(string(index))
	if err != nil {
		return nil, fmt.Errorf("parse frontend index.html: %w", err)
	}

	assets := http.FileServer(http.FS(files))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)

			return
		}

		name := strings.TrimPrefix(r.URL.Path, "/")
		if hidden(name) {
			http.NotFound(w, r)

			return
		}

		if name == "index.html" || path.Ext(name) == "" {
			serveDocument(w, r, document)

			return
		}

		if !fs.ValidPath(name) {
			http.NotFound(w, r)

			return
		}

		assets.ServeHTTP(w, r)
	}), nil
}

func hidden(name string) bool {
	return slices.ContainsFunc(strings.Split(name, "/"), func(segment string) bool {
		return strings.HasPrefix(segment, ".")
	})
}

func serveDocument(w http.ResponseWriter, r *http.Request, document *template.Template) {
	nonce := rand.Text()

	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().
		Set("Content-Security-Policy", strings.Replace(middleware.ContentSecurityPolicy, "style-src 'self'", "style-src 'self' 'nonce-"+nonce+"'", 1))

	if r.Method == http.MethodHead {
		return
	}

	if err := document.Execute(w, struct{ Nonce string }{Nonce: nonce}); err != nil {
		slog.ErrorContext(r.Context(), "render application document", slog.Any("error", err))
	}
}
