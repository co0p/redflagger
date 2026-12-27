package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

func requireConfig(baseURL, adminToken string) (string, error) {
	baseURL = strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if baseURL == "" {
		return "", errors.New("REMOTE_API_URL is required")
	}
	if adminToken == "" {
		return "", errors.New("REDFLAGGER_ADMIN_TOKEN is required")
	}
	return baseURL, nil
}

func doJSON(client *http.Client, method, endpoint, adminToken string, body io.Reader, output any) error {
	request, err := http.NewRequest(method, endpoint, body)
	if err != nil {
		return err
	}
	request.Header.Set("Accept", "application/json")
	request.Header.Set("Authorization", "Bearer "+adminToken)
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		payload, _ := io.ReadAll(io.LimitReader(response.Body, 4096))
		detail := strings.TrimSpace(string(payload))
		var problem struct {
			Detail string `json:"detail"`
		}
		if json.Unmarshal(payload, &problem) == nil && problem.Detail != "" {
			detail = problem.Detail
		}
		return fmt.Errorf("%s %s returned HTTP %d: %s", method, endpoint, response.StatusCode, detail)
	}
	if output == nil {
		return nil
	}
	return json.NewDecoder(response.Body).Decode(output)
}

func runCreate(client *http.Client, baseURL, adminToken string, args []string, out io.Writer) error {
	flags := flag.NewFlagSet("create", flag.ContinueOnError)
	flags.SetOutput(io.Discard)
	meta := flags.String("meta", "", "free-text token metadata")
	if err := flags.Parse(args); err != nil {
		return fmt.Errorf("create: %w", err)
	}
	if flags.NArg() != 0 {
		return fmt.Errorf("create: unexpected arguments: %s", strings.Join(flags.Args(), " "))
	}
	payload, err := json.Marshal(map[string]string{"meta": *meta})
	if err != nil {
		return err
	}
	var created struct {
		ID        string `json:"id"`
		Token     string `json:"token"`
		Meta      string `json:"meta"`
		CreatedAt string `json:"createdAt"`
	}
	if err := doJSON(client, http.MethodPost, baseURL+"/admin/tokens", adminToken, bytes.NewReader(payload), &created); err != nil {
		return err
	}
	fmt.Fprintf(out, "id: %s\ntoken: %s\nmeta: %s\ncreatedAt: %s\n", created.ID, created.Token, created.Meta, created.CreatedAt)
	return nil
}

func runList(client *http.Client, baseURL, adminToken string, args []string, out io.Writer) error {
	if len(args) != 0 {
		return fmt.Errorf("list: unexpected arguments: %s", strings.Join(args, " "))
	}
	var listed struct {
		Tokens []struct {
			ID        string  `json:"id"`
			Token     string  `json:"token"`
			Meta      string  `json:"meta"`
			CreatedAt string  `json:"createdAt"`
			RevokedAt *string `json:"revokedAt"`
		} `json:"tokens"`
	}
	if err := doJSON(client, http.MethodGet, baseURL+"/admin/tokens", adminToken, nil, &listed); err != nil {
		return err
	}
	if len(listed.Tokens) == 0 {
		fmt.Fprintln(out, "No tokens.")
		return nil
	}
	fmt.Fprintln(out, "ID\tSTATUS\tTOKEN\tCREATED\tREVOKED\tMETA")
	for _, token := range listed.Tokens {
		status := "active"
		revoked := "-"
		if token.RevokedAt != nil {
			status = "revoked"
			revoked = *token.RevokedAt
		}
		fmt.Fprintf(out, "%s\t%s\t%s\t%s\t%s\t%s\n", token.ID, status, token.Token, token.CreatedAt, revoked, token.Meta)
	}
	return nil
}

func runRevoke(client *http.Client, baseURL, adminToken string, args []string, out io.Writer) error {
	if len(args) != 1 || strings.TrimSpace(args[0]) == "" {
		return errors.New("revoke: usage: token-admin revoke <id>")
	}
	var revoked struct {
		ID        string `json:"id"`
		RevokedAt string `json:"revokedAt"`
	}
	endpoint := baseURL + "/admin/tokens/" + url.PathEscape(args[0])
	if err := doJSON(client, http.MethodDelete, endpoint, adminToken, nil, &revoked); err != nil {
		return err
	}
	fmt.Fprintf(out, "revoked %s at %s\n", revoked.ID, revoked.RevokedAt)
	return nil
}

func run(args []string, baseURL, adminToken string, out io.Writer) error {
	if len(args) == 0 {
		return errors.New("usage: token-admin <create|list|revoke> ...")
	}
	baseURL, err := requireConfig(baseURL, adminToken)
	if err != nil {
		return err
	}
	client := &http.Client{Timeout: 30 * time.Second}
	switch args[0] {
	case "create":
		return runCreate(client, baseURL, adminToken, args[1:], out)
	case "list":
		return runList(client, baseURL, adminToken, args[1:], out)
	case "revoke":
		return runRevoke(client, baseURL, adminToken, args[1:], out)
	default:
		return fmt.Errorf("unknown command %q (use create, list, or revoke)", args[0])
	}
}

func main() {
	if err := run(os.Args[1:], os.Getenv("REMOTE_API_URL"), os.Getenv("REDFLAGGER_ADMIN_TOKEN"), os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
