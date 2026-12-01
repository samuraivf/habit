package transport

import (
	"net/http"

	"connectrpc.com/connect/v2"
	"connectrpc.com/connect/v2/connecthttp"
	"connectrpc.com/validate"

	"github.com/samuraivf/habit/internal/database"
	"github.com/samuraivf/habit/internal/gen/habit/v1/habitv1connect"
	"github.com/samuraivf/habit/internal/services/boards"
	"github.com/samuraivf/habit/internal/services/workspaces"
	"github.com/samuraivf/habit/internal/transport/handlers"
	"github.com/samuraivf/habit/internal/transport/middleware"
)

const maxRequestBytes = 64 << 10

type routes struct {
	sessions    *middleware.Sessions
	auth        *handlers.Auth
	boards      *boards.Service
	workspaces  *workspaces.Service
	healthCheck database.HealthCheck
	web         http.Handler
}

func newRouter(routes routes) http.Handler {
	mux := http.NewServeMux()

	registerAuthRoutes(mux, routes.auth)
	registerRPCRoutes(mux, routes)
	registerHealthRoutes(mux, routes.healthCheck)
	mux.Handle("/", routes.web)

	return middleware.SecurityHeaders(mux)
}

func registerAuthRoutes(mux *http.ServeMux, auth *handlers.Auth) {
	mux.Handle("GET /auth/login", middleware.NoStore(http.HandlerFunc(auth.Login)))
	mux.Handle("GET /auth/callback", middleware.NoStore(http.HandlerFunc(auth.Callback)))
	mux.Handle("POST /auth/logout", middleware.NoStore(http.HandlerFunc(auth.Logout)))
}

func registerRPCRoutes(mux *http.ServeMux, routes routes) {
	dispatcher := connect.NewServer(
		middleware.ErrorCodes(),
		routes.sessions.ProtectMutations(),
		validate.NewServerInterceptor(),
	)

	habitv1connect.RegisterSessionServiceHandler(dispatcher, handlers.NewSession(routes.workspaces))
	habitv1connect.RegisterBoardServiceHandler(dispatcher, handlers.NewBoards(routes.boards))
	habitv1connect.RegisterEntryServiceHandler(dispatcher, handlers.NewEntries(routes.boards))

	rpc := http.NewServeMux()
	connecthttp.Mount(rpc, dispatcher, connecthttp.WithReadMaxBytes(maxRequestBytes))

	protected := middleware.NoStore(routes.sessions.Authenticate(rpc))

	for _, name := range []string{
		habitv1connect.SessionServiceName,
		habitv1connect.BoardServiceName,
		habitv1connect.EntryServiceName,
	} {
		mux.Handle("/"+name+"/", protected)
	}
}

func registerHealthRoutes(mux *http.ServeMux, healthCheck database.HealthCheck) {
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})

	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		if err := healthCheck(r.Context()); err != nil {
			w.WriteHeader(http.StatusServiceUnavailable)

			return
		}

		w.WriteHeader(http.StatusNoContent)
	})
}
