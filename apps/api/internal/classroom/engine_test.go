package classroom

import (
	"math"
	"math/big"
	"testing"
)

func n(v float64) *int64 { x := int64(math.Round(v * 100)); return &x }

func ptr[T any](v T) *T { return &v }

var defaults = Settings{KKTP: 75, Weights: Weights{Task: 30, Unit: 40, Midterm: 15, Final: 15}, EnrichmentMin: ptr(90), RemedialCapped: true}

func column(id, kind string) Assessment {
	return Assessment{ID: id, Kind: kind, Objective: "tujuan " + id, MaxScore: 100}
}

func TestEmptyKindsShareTheirWeight(t *testing.T) {
	g := defaults.grade("s", []Assessment{column("a", Task), column("b", Unit), column("c", Unit)}, map[string]cell{
		"a": {score: n(80)}, "b": {score: n(70)}, "c": {score: n(91)},
	})
	// (30 * 80 + 40 * 80.5) / 70 = 80.2857
	if *g.Exact != 80.28 || *g.Rounded != 80 || g.Status != Passed || !g.provisional() || len(g.MissingKinds) != 2 {
		t.Fatalf("got %v %v %s %v", *g.Exact, *g.Rounded, g.Status, g.MissingKinds)
	}
	if g.Kinds[1].Share != 42.85 || g.Kinds[2].Share != 57.14 || g.Kinds[3].Share != 0 {
		t.Fatalf("shares %+v", g.Kinds)
	}
	if g.Description != "Menunjukkan penguasaan yang baik dalam tujuan c. Perlu bimbingan dalam tujuan b." {
		t.Fatal(g.Description)
	}
}

func TestRemedialNeverLowersAndStopsAtKKTP(t *testing.T) {
	a := column("a", Unit)
	open := defaults
	open.RemedialCapped = false
	for _, x := range []struct {
		s    Settings
		c    cell
		want float64
	}{
		{defaults, cell{score: n(60), remedial: n(95)}, 75},
		{open, cell{score: n(60), remedial: n(95)}, 95},
		{defaults, cell{score: n(80), remedial: n(10)}, 80},
		{defaults, cell{score: n(60), remedial: n(70.5)}, 70.5},
	} {
		if got := *truncated(x.s.effective(x.c, a)); got != x.want {
			t.Errorf("effective %v, want %v", got, x.want)
		}
	}
	if defaults.effective(cell{excused: true}, a) != nil {
		t.Error("an excused student must not count as zero")
	}
}

func TestRoundingHappensOnce(t *testing.T) {
	for _, x := range []struct {
		score   float64
		max     int
		exact   float64
		rounded int
		status  string
	}{
		{74.5, 100, 74.5, 75, Passed},
		{74.49, 100, 74.49, 74, Remedial},
		{2, 3, 66.66, 67, Remedial},
		{89.5, 100, 89.5, 90, Enrichment},
	} {
		a := column("a", Unit)
		a.MaxScore = x.max
		g := defaults.grade("s", []Assessment{a}, map[string]cell{"a": {score: n(x.score)}})
		if *g.Exact != x.exact || *g.Rounded != x.rounded || g.Status != x.status {
			t.Errorf("%v/%d: got %v %d %s", x.score, x.max, *g.Exact, *g.Rounded, g.Status)
		}
	}
}

func TestReasonsWithoutAFinalGrade(t *testing.T) {
	a := column("a", Formative)
	if g := defaults.grade("s", []Assessment{a}, nil); g.Reason != reasonNoScores || g.Status != NoScore || g.Rounded != nil {
		t.Errorf("no scores: %+v", g)
	}
	if g := defaults.grade("s", []Assessment{a}, map[string]cell{"a": {score: n(90)}}); g.Reason != reasonZeroWeight || g.Rounded != nil {
		t.Errorf("zero weight: %+v", g)
	}
}

func TestClassStats(t *testing.T) {
	st := defaults.stats(nil)
	if st.Count != 0 || st.Mean != nil {
		t.Fatalf("empty: %+v", st)
	}
	a := column("a", Unit)
	values := []*big.Rat{nil}
	for _, v := range []float64{60, 80, 95} {
		values = append(values, defaults.effective(cell{score: n(v)}, a))
	}
	st = defaults.stats(values)
	if st.Count != 3 || *st.Mean != 78.33 || *st.Deviation != 14.34 || st.Passed != 2 || st.Remedial != 1 || st.Enrichment != 1 || *st.PassRate != 66.67 {
		t.Fatalf("got %+v mean %v deviation %v rate %v", st, *st.Mean, *st.Deviation, *st.PassRate)
	}
}
