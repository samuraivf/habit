package integration_test

import (
	"fmt"
	"net/http"
	"net/http/cookiejar"
	"net/url"

	"connectrpc.com/connect/v2"
	"connectrpc.com/connect/v2/connecthttp"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/gen/habit/v1/habitv1connect"
)

func (s *Suite) TestRequestsWithoutASessionAreUnauthenticated() {
	session := habitv1connect.NewSessionServiceClient(
		connect.NewClient(connecthttp.NewTransport(http.DefaultClient, s.baseURL)),
	)

	_, err := session.GetSession(s.T().Context(), &habitv1.GetSessionRequest{})
	s.requireCode(connect.CodeUnauthenticated, err)
}

func (s *Suite) TestFirstSignInKeepsTheBrowserTimezone() {
	for timezone, expected := range map[string]string{
		"Pacific/Kiritimati": "Pacific/Kiritimati",
		"Mars/Olympus":       "UTC",
		"":                   "UTC",
	} {
		s.Run(timezone, func() {
			owner := s.signInFrom(timezone)

			s.Require().Equal(expected, owner.currentSession().GetWorkspace().GetTimeZone())
			s.Require().Equal(expected, s.storedTimezone(owner))
		})
	}
}

func (s *Suite) TestMutationsNeedTheOriginAndCSRFToken() {
	owner := s.signIn()
	csrf := owner.headers.csrf

	owner.headers.csrf = "forged"

	_, err := owner.boards.CreateBoard(s.T().Context(), newBoard())
	s.requireCode(connect.CodePermissionDenied, err)

	owner.headers.csrf = csrf
	owner.headers.origin = "http://attacker.test"

	_, err = owner.boards.CreateBoard(s.T().Context(), newBoard())
	s.requireCode(connect.CodePermissionDenied, err)

	owner.headers.origin = s.baseURL

	listed, err := owner.boards.ListBoards(s.T().Context(), &habitv1.ListBoardsRequest{})
	s.Require().NoError(err)
	s.Require().Empty(listed.GetBoards())
}

func (s *Suite) TestSignOutEndsTheSession() {
	owner := s.signIn()

	application, err := url.Parse(s.baseURL)
	s.Require().NoError(err)

	cookies := owner.http.Jar.Cookies(application)
	s.Require().NotEmpty(cookies)

	owner.headers.csrf = "forged"
	s.Require().Equal(http.StatusForbidden, s.send(owner.http, http.MethodPost, "/auth/logout").status)

	owner.headers.csrf = ""
	s.Require().NoError(s.reloadCSRF(owner))
	s.Require().Equal(http.StatusNoContent, s.send(owner.http, http.MethodPost, "/auth/logout").status)

	owner.http.Jar.SetCookies(application, cookies)

	_, err = owner.session.GetSession(s.T().Context(), &habitv1.GetSessionRequest{})
	s.requireCode(connect.CodeUnauthenticated, err)
	s.Require().Equal(http.StatusUnauthorized, s.send(owner.http, http.MethodPost, "/auth/logout").status)
}

func (s *Suite) reloadCSRF(c *client) error {
	response, err := c.session.GetSession(s.T().Context(), &habitv1.GetSessionRequest{})
	if err != nil {
		return fmt.Errorf("reload session: %w", err)
	}

	c.headers.csrf = response.GetSession().GetCsrfToken()

	return nil
}

func (s *Suite) TestCallbackRejectsBrokenSignIns() {
	jar, err := cookiejar.New(nil)
	s.Require().NoError(err)

	client := &http.Client{Jar: jar, CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}

	s.Run("without a sign-in attempt", func() {
		response := s.send(client, http.MethodGet, "/auth/callback?state=x&code=y")
		s.Require().Equal(http.StatusBadRequest, response.status)
	})

	s.Run("with a provider error", func() {
		s.Require().Equal(http.StatusFound, s.send(client, http.MethodGet, "/auth/login").status)

		response := s.send(client, http.MethodGet, "/auth/callback?error=access_denied")
		s.Require().Equal(http.StatusBadRequest, response.status)
	})

	s.Run("with a forged state", func() {
		s.Require().Equal(http.StatusFound, s.send(client, http.MethodGet, "/auth/login").status)

		response := s.send(client, http.MethodGet, "/auth/callback?state=forged&code=y")
		s.Require().Equal(http.StatusBadRequest, response.status)
	})

	s.Run("with an unknown code", func() {
		login := s.send(client, http.MethodGet, "/auth/login")
		s.Require().Equal(http.StatusFound, login.status)

		redirect, err := url.Parse(login.header.Get("Location"))
		s.Require().NoError(err)

		query := url.Values{"state": {redirect.Query().Get("state")}, "code": {"unknown"}}
		response := s.send(client, http.MethodGet, "/auth/callback?"+query.Encode())
		s.Require().Equal(http.StatusBadRequest, response.status)
	})
}

func (s *Suite) TestLoginRedirectsToTheConfiguredHost() {
	client := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}

	request, err := http.NewRequestWithContext(s.T().Context(), http.MethodGet, s.baseURL+"/auth/login", nil)
	s.Require().NoError(err)

	request.Host = "attacker.test"

	response, err := client.Do(request)
	s.Require().NoError(err)
	s.Require().NoError(response.Body.Close())
	s.Require().Equal(http.StatusSeeOther, response.StatusCode)
	s.Require().Equal(s.baseURL+"/auth/login", response.Header.Get("Location"))
}
