package main

import "context"

func analyzeText(ctx context.Context, engine AnalysisEngine, text string) (AnalysisResult, error) {
	return engine.Analyze(ctx, text)
}

func getHealth(engine AnalysisEngine) Health {
	return Health{Status: "ok", Mode: engine.Mode(), Model: engine.ModelName()}
}
