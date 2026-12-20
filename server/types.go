package main

type Severity string
type RiskRating string
type AnalysisSource string

const (
	SeverityLow    Severity = "low"
	SeverityMedium Severity = "medium"
	SeverityHigh   Severity = "high"
)

const (
	RatingLow      RiskRating = "low"
	RatingModerate RiskRating = "moderate"
	RatingHigh     RiskRating = "high"
	RatingSevere   RiskRating = "severe"
)

const (
	SourceRules    AnalysisSource = "rules"
	SourceOnDevice AnalysisSource = "on-device"
	SourceRemote   AnalysisSource = "remote"
)

var categories = []string{
	"love-bombing", "negging", "gaslighting", "pushiness", "boundary-violation",
	"isolation", "jealousy-control", "financial-request", "early-intimacy-pressure",
	"vague-identity", "guilt-trip", "aggression", "stonewalling-breadcrumbing",
	"scorekeeping-conditional-warmth", "future-faking", "victimhood",
	"urgency-manufacturing", "hostility-dominance", "emotional-volatility",
	"self-centeredness", "impulsivity",
}

type RedFlag struct {
	Category    string   `json:"category"`
	Severity    Severity `json:"severity"`
	Confidence  float64  `json:"confidence"`
	Snippet     string   `json:"snippet"`
	Explanation string   `json:"explanation"`
}

type AnalysisResult struct {
	RiskScore         int            `json:"riskScore"`
	Rating            RiskRating     `json:"rating"`
	OverallConfidence float64        `json:"overallConfidence"`
	Flags             []RedFlag      `json:"flags"`
	Source            AnalysisSource `json:"source"`
	Model             string         `json:"model,omitempty"`
}

type Health struct {
	Status string `json:"status"`
	Mode   string `json:"mode"`
	Model  string `json:"model"`
}
