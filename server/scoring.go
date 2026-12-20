package main

import (
	"fmt"
	"math"
	"strings"
)

func stringsTrim(value string) string { return strings.TrimSpace(value) }

func contains(values []string, value string) bool {
	for _, candidate := range values {
		if candidate == value {
			return true
		}
	}
	return false
}

type analysisError string

func (e analysisError) Error() string { return string(e) }

func errInvalidAnalysis(message string) error {
	return analysisError(fmt.Sprintf("invalid analysis: %s", message))
}

func severityPoints(severity Severity) int {
	switch severity {
	case SeverityLow:
		return 15
	case SeverityMedium:
		return 30
	case SeverityHigh:
		return 50
	default:
		return 0
	}
}

func ratingForScore(score int) RiskRating {
	switch {
	case score >= 70:
		return RatingSevere
	case score >= 40:
		return RatingHigh
	case score >= 20:
		return RatingModerate
	default:
		return RatingLow
	}
}

func normalizeResult(result AnalysisResult) AnalysisResult {
	score := 0
	confidence := 0.0
	for _, flag := range result.Flags {
		score += severityPoints(flag.Severity)
		confidence += flag.Confidence
	}
	if score > 100 {
		score = 100
	}
	result.RiskScore = score
	result.Rating = ratingForScore(score)
	if len(result.Flags) == 0 {
		result.OverallConfidence = 0
	} else {
		result.OverallConfidence = math.Floor(confidence/float64(len(result.Flags))*100+0.5) / 100
	}
	if result.Flags == nil {
		result.Flags = []RedFlag{}
	}
	return result
}

func validateResult(result AnalysisResult) error {
	if result.Flags == nil {
		return errInvalidAnalysis("flags must be an array")
	}
	if result.RiskScore < 0 || result.RiskScore > 100 {
		return errInvalidAnalysis("riskScore must be between 0 and 100")
	}
	if result.Rating != RatingLow && result.Rating != RatingModerate && result.Rating != RatingHigh && result.Rating != RatingSevere {
		return errInvalidAnalysis("rating is invalid")
	}
	if math.IsNaN(result.OverallConfidence) || math.IsInf(result.OverallConfidence, 0) || result.OverallConfidence < 0 || result.OverallConfidence > 1 {
		return errInvalidAnalysis("overallConfidence must be between 0 and 1")
	}
	if result.Source != "" && result.Source != SourceRules && result.Source != SourceOnDevice && result.Source != SourceRemote {
		return errInvalidAnalysis("source is invalid")
	}
	for _, flag := range result.Flags {
		if !contains(categories, flag.Category) ||
			(flag.Severity != SeverityLow && flag.Severity != SeverityMedium && flag.Severity != SeverityHigh) ||
			math.IsNaN(flag.Confidence) || math.IsInf(flag.Confidence, 0) || flag.Confidence < 0 || flag.Confidence > 1 {
			return errInvalidAnalysis("flag does not match the AnalysisResult contract")
		}
	}
	return nil
}
