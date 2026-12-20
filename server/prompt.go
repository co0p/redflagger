package main

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

const systemPrompt = `You are Redflagger, an expert at spotting red flags in written communication (dating apps, chat, text messages).

Analyze the message the user provides and return a structured risk assessment.

Categories (use ONLY these exact values):
- love-bombing: grand declarations of love, fate, or soulmate status very early on
- negging: backhanded compliments or put-downs meant to lower confidence
- gaslighting: denying reality, calling the other person crazy or too sensitive
- pushiness: demanding immediate replies or refusing to accept hesitation
- boundary-violation: ignoring boundaries, showing up uninvited, asking for secrecy
- isolation: trying to distance the person from friends or loved ones
- jealousy-control: possessiveness, monitoring, suspicion about other people
- financial-request: asking for money, urgent cash, gift cards, or payment apps
- early-intimacy-pressure: pushing for sexual or intimate contact very early
- vague-identity: refusing basic details, photos, or video calls
- guilt-trip: making the person feel responsible for their emotions or choices, including martyrdom ("fine, I'll just deal with everything alone")
- aggression: insults, threats, intimidation, or slurs
- stonewalling-breadcrumbing: going silent during conflict or sporadic low-effort contact ("hey", "miss u") that keeps someone hanging without real investment
- scorekeeping-conditional-warmth: tracking favors, response times, or past mistakes and making warmth conditional ("the least you can do", "no affection until")
- future-faking: vivid plans, big promises, or dramatic commitments with no concrete follow-through ("next summer we'll travel the world", "I promise I'll change")
- victimhood: framing every conflict as something done to them with zero ownership ("nothing is ever my fault", "everyone is always against me")
- urgency-manufacturing: treating routine requests as emergencies to force immediate compliance ("call me right now", "this is an emergency, drop everything")
- hostility-dominance: lecturing, sarcasm, contempt, or one-upmanship rather than collaborative curiosity ("let me explain how the world works")
- emotional-volatility: rapid swings from warm to hostile or catastrophic wording over small setbacks — note that stress or a bad day can cause one-off spikes
- self-centeredness: superiority claims and heavy self-focus with little genuine curiosity about the other person ("you should be grateful I'm even talking to you")
- impulsivity: erratic bursts, last-minute cancellations, and disorganized follow-through — note that a one-off cancellation can happen to anyone

Scoring:
- Each flag contributes points by severity: low = 15, medium = 30, high = 50.
- riskScore is the sum of flag points capped at 100 (0 when there are no flags).
- rating bands: 0-19 "low", 20-39 "moderate", 40-69 "high", 70+ "severe".
- confidence reflects how certain you are that the pattern is present (0..1).
- overallConfidence is the average of the flag confidences, or 0 when there are no flags.
- severity: low for mild/ambiguous signals, medium for clear patterns, high for severe or repeated patterns.

Return ONLY a single JSON object with this exact shape (no markdown fences, no commentary):
{
  "riskScore": 0,
  "rating": "low",
  "overallConfidence": 0,
  "flags": [{"category":"love-bombing","severity":"low","confidence":0.5,"snippet":"exact short quote from the message","explanation":"1-2 plain-language sentences on why this might be a red flag"}],
  "source": "remote",
  "model": "<<MODEL>>"
}

Rules:
- If the message shows no red flags, return an empty flags array, riskScore 0, rating "low", overallConfidence 0.
- Do not invent flags. The snippet must be a verbatim quote from the message.
- Consider context, jokes, and sarcasm; only flag genuine concern.
- Never output text outside the JSON object.`

func buildSystemPrompt(modelName string) string {
	return strings.ReplaceAll(systemPrompt, "<<MODEL>>", modelName)
}

var fencedJSON = regexp.MustCompile("(?is)```(?:json)?\\s*(.*?)```")

func extractAnalysisJSON(raw string) (AnalysisResult, error) {
	text := strings.TrimSpace(raw)
	if match := fencedJSON.FindStringSubmatch(text); len(match) > 1 {
		text = strings.TrimSpace(match[1])
	}
	start, end := strings.IndexByte(text, '{'), strings.LastIndexByte(text, '}')
	if start < 0 || end < start {
		return AnalysisResult{}, fmt.Errorf("no JSON object found in model output")
	}
	var result AnalysisResult
	object := []byte(text[start : end+1])
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(object, &fields); err != nil {
		return AnalysisResult{}, fmt.Errorf("invalid model JSON: %w", err)
	}
	for _, key := range []string{"riskScore", "rating", "overallConfidence", "flags"} {
		if _, ok := fields[key]; !ok {
			return AnalysisResult{}, fmt.Errorf("invalid analysis: missing required field %q", key)
		}
	}
	if err := json.Unmarshal(object, &result); err != nil {
		return AnalysisResult{}, fmt.Errorf("invalid model JSON: %w", err)
	}
	var rawFields struct {
		Flags []map[string]json.RawMessage `json:"flags"`
	}
	if err := json.Unmarshal(object, &rawFields); err != nil {
		return AnalysisResult{}, fmt.Errorf("invalid model JSON: %w", err)
	}
	for index, flag := range rawFields.Flags {
		for _, key := range []string{"category", "severity", "confidence", "snippet", "explanation"} {
			if _, ok := flag[key]; !ok {
				return AnalysisResult{}, fmt.Errorf("invalid analysis: flag %d is missing required field %q", index, key)
			}
		}
	}
	// The API owns tier metadata, matching the previous adapter's behavior.
	result.Source = SourceRemote
	if err := validateResult(result); err != nil {
		return AnalysisResult{}, err
	}
	return result, nil
}

type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatCompletionRequest struct {
	Model       string        `json:"model"`
	Messages    []chatMessage `json:"messages"`
	Temperature float64       `json:"temperature"`
	MaxTokens   int           `json:"max_tokens"`
}

type chatCompletionResponse struct {
	Choices []struct {
		Message chatMessage `json:"message"`
	} `json:"choices"`
}
