package integration_test

import (
	"net/http"
	"strings"
)

func (s *Suite) TestHealthEndpointsReportTheApplicationState() {
	s.Require().Equal(http.StatusNoContent, s.send(http.DefaultClient, http.MethodGet, "/healthz").status)
	s.Require().Equal(http.StatusNoContent, s.send(http.DefaultClient, http.MethodGet, "/readyz").status)
}

func (s *Suite) TestApplicationDocumentCarriesAFreshStyleNonce() {
	first := s.document("/")
	second := s.document("/settings")
	direct := s.document("/index.html")
	archive := s.document("/archive")

	s.Require().Equal("no-store", first.header.Get("Cache-Control"))
	s.Require().Equal("nosniff", first.header.Get("X-Content-Type-Options"))
	s.Require().Equal("same-origin", first.header.Get("Referrer-Policy"))

	firstNonce := nonce(first.header.Get("Content-Security-Policy"))
	secondNonce := nonce(second.header.Get("Content-Security-Policy"))

	s.Require().NotContains(first.header.Get("Content-Security-Policy"), "unsafe-inline")
	s.Require().Contains(first.header.Get("Content-Security-Policy"), "script-src 'self'")
	s.Require().NotEmpty(firstNonce)
	s.Require().NotEqual(firstNonce, secondNonce)
	s.Require().Contains(first.body, `nonce="`+firstNonce+`"`)
	s.Require().Contains(second.body, `nonce="`+secondNonce+`"`)
	s.Require().Contains(direct.body, `nonce="`+nonce(direct.header.Get("Content-Security-Policy"))+`"`)
	s.Require().Contains(archive.body, `nonce="`+nonce(archive.header.Get("Content-Security-Policy"))+`"`)
}

func (s *Suite) TestUnknownFilesAndMethodsAreRejected() {
	s.Require().Equal(http.StatusNotFound, s.send(http.DefaultClient, http.MethodGet, "/missing.js").status)

	for _, hidden := range []string{"/.hidden.js", "/.git/config", "/.well-known/x", "/assets/.x", "/archive/.x"} {
		s.Require().Equal(http.StatusNotFound, s.send(http.DefaultClient, http.MethodGet, hidden).status, hidden)
	}

	s.Require().Equal(http.StatusMethodNotAllowed, s.send(http.DefaultClient, http.MethodPost, "/").status)
}

func (s *Suite) document(path string) reply {
	page := s.send(http.DefaultClient, http.MethodGet, path)
	s.Require().Equal(http.StatusOK, page.status)

	return page
}

func nonce(policy string) string {
	_, remainder, _ := strings.Cut(policy, "'nonce-")
	value, _, _ := strings.Cut(remainder, "'")

	return value
}
