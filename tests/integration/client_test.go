package integration_test

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"strings"
	"time"
	"uuid"

	"connectrpc.com/connect/v2"
	"connectrpc.com/connect/v2/connecthttp"
	"google.golang.org/genproto/googleapis/type/date"
	"google.golang.org/protobuf/proto"

	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
	"github.com/samuraivf/habit/internal/gen/habit/v1/habitv1connect"
)

const tenth = 100

type client struct {
	subject  string
	suite    *Suite
	http     *http.Client
	headers  *requestHeaders
	boards   habitv1connect.BoardServiceClient
	entries  habitv1connect.EntryServiceClient
	session  habitv1connect.SessionServiceClient
	timezone *time.Location
}

type requestHeaders struct {
	base   http.RoundTripper
	origin string
	csrf   string
}

func (h *requestHeaders) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())

	if h.origin != "" {
		r.Header.Set("Origin", h.origin)
	}

	if h.csrf != "" {
		r.Header.Set("X-CSRF-Token", h.csrf)
	}

	response, err := h.base.RoundTrip(r)
	if err != nil {
		return nil, fmt.Errorf("send %s %s: %w", r.Method, r.URL.Path, err)
	}

	return response, nil
}

func (s *Suite) signIn() *client {
	return s.signInFrom("UTC")
}

func (s *Suite) signInFrom(timezone string) *client {
	return s.signInAs(uuid.NewV4().String(), timezone)
}

func (s *Suite) signInAs(subject, timezone string) *client {
	jar, err := cookiejar.New(nil)
	s.Require().NoError(err)

	headers := &requestHeaders{base: http.DefaultTransport}
	browser := &http.Client{Jar: jar, Transport: headers, Timeout: 30 * time.Second}

	s.completeSignIn(browser, subject, timezone)

	rpc := connect.NewClient(connecthttp.NewTransport(browser, s.baseURL))
	signedIn := &client{
		subject: subject,
		suite:   s,
		http:    browser,
		headers: headers,
		boards:  habitv1connect.NewBoardServiceClient(rpc),
		entries: habitv1connect.NewEntryServiceClient(rpc),
		session: habitv1connect.NewSessionServiceClient(rpc),
	}

	session := signedIn.currentSession()
	s.Require().NotEmpty(session.GetCsrfToken())

	headers.origin = s.baseURL
	headers.csrf = session.GetCsrfToken()

	signedIn.useTimezone(session.GetWorkspace().GetTimeZone())

	return signedIn
}

func (s *Suite) completeSignIn(browser *http.Client, subject, timezone string) {
	loginPage := s.send(browser, http.MethodGet, "/auth/login?"+url.Values{"timezone": {timezone}}.Encode())
	s.Require().Equal(http.StatusOK, loginPage.status)

	claims, err := json.Marshal(map[string]string{"name": "User " + subject, "email": subject + "@example.test"})
	s.Require().NoError(err)

	form := url.Values{"username": {subject}, "claims": {string(claims)}}

	consent, err := http.NewRequestWithContext(
		s.T().Context(),
		http.MethodPost,
		loginPage.url.String(),
		strings.NewReader(form.Encode()),
	)
	s.Require().NoError(err)

	consent.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	landing, err := browser.Do(consent)
	s.Require().NoError(err)
	s.Require().NoError(landing.Body.Close())
	s.Require().Equal(s.baseURL+"/", landing.Request.URL.String())
}

func (c *client) currentSession() *habitv1.Session {
	response, err := c.session.GetSession(c.suite.T().Context(), &habitv1.GetSessionRequest{})
	c.suite.Require().NoError(err)

	return response.GetSession()
}

func (c *client) useTimezone(name string) {
	location, err := time.LoadLocation(name)
	c.suite.Require().NoError(err)

	c.timezone = location
}

func (c *client) createBoard() *habitv1.Board {
	return c.createBoardWith(newBoard())
}

func (c *client) createBoardWith(request *habitv1.CreateBoardRequest) *habitv1.Board {
	response, err := c.boards.CreateBoard(c.suite.T().Context(), request)
	c.suite.Require().NoError(err)

	return response.GetBoard()
}

func newBoard() *habitv1.CreateBoardRequest {
	return &habitv1.CreateBoardRequest{
		RequestId:    uuid.NewV4().String(),
		Name:         "Study",
		Unit:         "hours",
		UnitSingular: "hour",
		ClickAmount:  tenth,
		Color:        habitv1.BoardColor_BOARD_COLOR_TEAL,
	}
}

func (c *client) record(board *habitv1.Board, requestID string) (*habitv1.Entry, error) {
	return c.recordOn(board, requestID, c.today())
}

func (c *client) recordOn(board *habitv1.Board, requestID string, day *date.Date) (*habitv1.Entry, error) {
	response, err := c.entries.CreateEntry(c.suite.T().Context(), &habitv1.CreateEntryRequest{
		RequestId: requestID,
		BoardId:   board.GetId(),
		Amount:    board.GetClickAmount(),
		Date:      day,
	})

	return response.GetEntry(), err
}

func (c *client) recordToday(board *habitv1.Board) *habitv1.Entry {
	entry, err := c.record(board, uuid.NewV4().String())
	c.suite.Require().NoError(err)

	return entry
}

func (c *client) entriesToday(boardID string) []*habitv1.Entry {
	return c.entriesBetween(boardID, &habitv1.DateRange{Start: c.today(), End: c.today()})
}

func (c *client) entriesBetween(boardID string, dates *habitv1.DateRange) []*habitv1.Entry {
	response, err := c.entries.ListEntries(c.suite.T().Context(), &habitv1.ListEntriesRequest{
		BoardId: boardID,
		Dates:   dates,
	})
	c.suite.Require().NoError(err)

	return response.GetEntries()
}

func (c *client) summarizeEntries(boardID string, dates *habitv1.DateRange) *habitv1.SummarizeEntriesResponse {
	response, err := c.entries.SummarizeEntries(c.suite.T().Context(), &habitv1.SummarizeEntriesRequest{
		BoardId: boardID,
		Dates:   dates,
	})
	c.suite.Require().NoError(err)

	return response
}

func (c *client) summarizePeriodOn(
	board *habitv1.Board,
	period habitv1.Period,
	day *date.Date,
) *habitv1.SummarizePeriodResponse {
	response, err := c.entries.SummarizePeriod(c.suite.T().Context(), &habitv1.SummarizePeriodRequest{
		BoardId: board.GetId(),
		Period:  period,
		Date:    day,
	})
	c.suite.Require().NoError(err)

	return response
}

func (c *client) createBoardWithTarget(target *habitv1.Target) *habitv1.Board {
	request := newBoard()
	request.Target = target

	return c.createBoardWith(request)
}

func (c *client) archiveBoard(board *habitv1.Board) *habitv1.Board {
	response, err := c.boards.ArchiveBoard(c.suite.T().Context(), &habitv1.ArchiveBoardRequest{
		Id:      board.GetId(),
		Version: board.GetVersion(),
	})
	c.suite.Require().NoError(err)

	return response.GetBoard()
}

func (c *client) listBoards(archived bool) []*habitv1.Board {
	response, err := c.boards.ListBoards(c.suite.T().Context(), &habitv1.ListBoardsRequest{Archived: archived})
	c.suite.Require().NoError(err)

	return response.GetBoards()
}

func (c *client) today() *date.Date {
	return c.day(0)
}

func (c *client) day(offset int) *date.Date {
	return dateOf(time.Now().In(c.timezone).AddDate(0, 0, offset))
}

func (c *client) calendarToday() time.Time {
	now := time.Now().In(c.timezone)

	return time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
}

func (c *client) startOfWeek() time.Time {
	day := c.calendarToday()

	for day.Weekday() != time.Monday {
		day = day.AddDate(0, 0, -1)
	}

	return day
}

func (c *client) startOfMonth() time.Time {
	today := c.calendarToday()

	return time.Date(today.Year(), today.Month(), 1, 0, 0, 0, 0, time.UTC)
}

func (c *client) startOfYear() time.Time {
	return time.Date(c.calendarToday().Year(), time.January, 1, 0, 0, 0, 0, time.UTC)
}

func (s *Suite) withinOneDay(check func(), clients ...*client) {
	for _, c := range clients {
		now := time.Now().In(c.timezone)
		midnight := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 0, 0, c.timezone)

		if untilMidnight := midnight.Sub(now); untilMidnight < dayChangeMargin {
			time.Sleep(untilMidnight + time.Second)
		}
	}

	check()
}

const dayChangeMargin = time.Minute

func dateOf(day time.Time) *date.Date {
	return &date.Date{Year: int32(day.Year()), Month: int32(day.Month()), Day: int32(day.Day())}
}

func datesOf(days ...time.Time) []*date.Date {
	dates := make([]*date.Date, 0, len(days))

	for _, day := range days {
		dates = append(dates, dateOf(day))
	}

	return dates
}

func isoDate(day *date.Date) string {
	return fmt.Sprintf("%04d-%02d-%02d", day.GetYear(), day.GetMonth(), day.GetDay())
}

func later(first, second time.Time) time.Time {
	if first.After(second) {
		return first
	}

	return second
}

func withTarget(total *habitv1.PeriodTotal, target *habitv1.Target) *habitv1.PeriodTotal {
	copied := proto.CloneOf(total)
	copied.Target = target

	return copied
}

func protoStrings[T fmt.Stringer](items []T) []string {
	result := make([]string, 0, len(items))

	for _, item := range items {
		result = append(result, item.String())
	}

	return result
}

type reply struct {
	status int
	header http.Header
	body   string
	url    *url.URL
}

func (s *Suite) send(browser *http.Client, method, path string) reply {
	request, err := http.NewRequestWithContext(s.T().Context(), method, s.baseURL+path, nil)
	s.Require().NoError(err)

	response, err := browser.Do(request)
	s.Require().NoError(err)

	body, err := io.ReadAll(response.Body)
	s.Require().NoError(err)
	s.Require().NoError(response.Body.Close())

	return reply{status: response.StatusCode, header: response.Header, body: string(body), url: response.Request.URL}
}

func winnerAndLoser(results []error) (int, int) {
	if results[0] != nil {
		return 1, 0
	}

	return 0, 1
}

func (s *Suite) requireCode(code connect.Code, err error) {
	s.Require().Equal(code, connect.CodeOf(err), "error: %v", err)
}
