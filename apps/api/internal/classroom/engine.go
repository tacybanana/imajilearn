package classroom

import (
	"math"
	"math/big"
	"slices"
	"strings"
)

// The grade formula. Values stay exact fractions until the one half-up rounding at the end,
// so the screen, the print pages and the workbook can never disagree.

const (
	Formative = "FORMATIF"
	Task      = "TUGAS_LKPD"
	Unit      = "SUMATIF_LM"
	Midterm   = "PTS"
	Final     = "PAS"

	NoScore    = "BELUM_ADA_NILAI"
	Remedial   = "PERLU_REMEDIAL"
	Passed     = "TUNTAS"
	Enrichment = "PENGAYAAN"

	reasonNoScores   = "NO_SCORES"
	reasonZeroWeight = "ONLY_ZERO_WEIGHT"
)

var kinds = []string{Formative, Task, Unit, Midterm, Final}

// remediable lists the kinds that accept a second attempt.
func remediable(kind string) bool { return kind == Unit || kind == Midterm || kind == Final }

type Weights struct {
	Formative int `json:"FORMATIF" minimum:"0" maximum:"100"`
	Task      int `json:"TUGAS_LKPD" minimum:"0" maximum:"100"`
	Unit      int `json:"SUMATIF_LM" minimum:"0" maximum:"100"`
	Midterm   int `json:"PTS" minimum:"0" maximum:"100"`
	Final     int `json:"PAS" minimum:"0" maximum:"100"`
}

func (w Weights) of(kind string) int64 {
	return int64(map[string]int{Formative: w.Formative, Task: w.Task, Unit: w.Unit, Midterm: w.Midterm, Final: w.Final}[kind])
}

type Settings struct {
	KKTP           int     `json:"kktp" minimum:"1" maximum:"100"`
	Weights        Weights `json:"weights"`
	EnrichmentMin  *int    `json:"enrichmentMin" minimum:"1" maximum:"100" doc:"Kosong bila pengayaan tidak dipakai"`
	RemedialCapped bool    `json:"remedialCapped" doc:"Nilai remedial paling tinggi sebesar KKTP"`
}

type Assessment struct {
	ID        string `json:"id" format:"uuid"`
	Kind      string `json:"kind" enum:"FORMATIF,TUGAS_LKPD,SUMATIF_LM,PTS,PAS"`
	Title     string `json:"title"`
	Objective string `json:"objective"`
	MaxScore  int    `json:"maxScore"`
	Day       string `json:"day" format:"date"`
	Version   int    `json:"version"`
	// The kind is empty while there is no link, and also after the document was deleted.
	DocumentID   *string `json:"documentId" format:"uuid"`
	DocumentKind string  `json:"documentKind" enum:",exam,worksheet"`
}

// cell holds one stored score in hundredths. A nil score means nothing was entered.
type cell struct {
	score, remedial *int64
	excused         bool
}

type GradeCell struct {
	Score     *float64 `json:"score"`
	Remedial  *float64 `json:"remedial"`
	Excused   bool     `json:"excused"`
	Effective *float64 `json:"effective" doc:"Skala 0 sampai 100, dua desimal, sebelum pembulatan"`
	Rounded   *int     `json:"rounded"`
}

type KindShare struct {
	Kind    string   `json:"kind" enum:"FORMATIF,TUGAS_LKPD,SUMATIF_LM,PTS,PAS"`
	Weight  int      `json:"weight"`
	Count   int      `json:"count"`
	Average *float64 `json:"average"`
	Share   float64  `json:"share" doc:"Bobot setelah jenis yang kosong dibagi rata ke jenis lain"`
}

type StudentGrade struct {
	StudentID          string               `json:"studentId" format:"uuid"`
	Cells              map[string]GradeCell `json:"cells" doc:"Kunci berupa ID penilaian"`
	Kinds              []KindShare          `json:"kinds"`
	Exact              *float64             `json:"exact"`
	Rounded            *int                 `json:"rounded"`
	Reason             string               `json:"reason" enum:",NO_SCORES,ONLY_ZERO_WEIGHT"`
	MissingKinds       []string             `json:"missingKinds" doc:"Jenis berbobot yang belum punya nilai. Nilai akhir masih sementara bila terisi"`
	Status             string               `json:"status" enum:"BELUM_ADA_NILAI,PERLU_REMEDIAL,TUNTAS,PENGAYAAN"`
	Strongest          string               `json:"strongest" doc:"Tujuan pembelajaran dengan capaian terbaik"`
	Weakest            string               `json:"weakest" doc:"Tujuan pembelajaran yang perlu bimbingan"`
	Description        string               `json:"description"`
	DescriptionVersion int                  `json:"descriptionVersion" doc:"0 selama deskripsi masih otomatis"`

	exact *big.Rat
}

func (g StudentGrade) provisional() bool { return g.Rounded != nil && len(g.MissingKinds) > 0 }

type Stats struct {
	Count      int      `json:"count"`
	Mean       *float64 `json:"mean"`
	Min        *float64 `json:"min"`
	Max        *float64 `json:"max"`
	Deviation  *float64 `json:"deviation"`
	Passed     int      `json:"passed" doc:"Termasuk pengayaan"`
	Remedial   int      `json:"remedial"`
	Enrichment int      `json:"enrichment"`
	PassRate   *float64 `json:"passRate"`
}

type AssessmentStats struct {
	AssessmentID string `json:"assessmentId" format:"uuid"`
	Stats
}

type ScoreDescription struct {
	Text    string
	Version int
}

// ratio reads hundredths over a maximum, which already is a percentage.
func ratio(hundredths int64, max int) *big.Rat { return big.NewRat(hundredths, int64(max)) }

func floor(r *big.Rat) int64 { return new(big.Int).Div(r.Num(), r.Denom()).Int64() }

func scaled(r *big.Rat, by int64) *big.Rat { return new(big.Rat).Mul(r, big.NewRat(by, 1)) }

func halfUp(r *big.Rat) int { return int(floor(new(big.Rat).Add(r, big.NewRat(1, 2)))) }

// truncated never rounds up, so 74.495 is not shown as 74.5 beside a printed 74.
func truncated(r *big.Rat) *float64 {
	if r == nil {
		return nil
	}
	v := float64(floor(scaled(r, 100))) / 100
	return &v
}

func rounded2(r *big.Rat) *float64 {
	v := float64(halfUp(scaled(r, 100))) / 100
	return &v
}

func points(hundredths *int64) *float64 {
	if hundredths == nil {
		return nil
	}
	v := float64(*hundredths) / 100
	return &v
}

// effective is the score that counts, from 0 to 100. A remedial never lowers the original.
func (s Settings) effective(c cell, a Assessment) *big.Rat {
	if c.excused || c.score == nil {
		return nil
	}
	best := ratio(*c.score, a.MaxScore)
	if c.remedial != nil && remediable(a.Kind) {
		second := ratio(*c.remedial, a.MaxScore)
		if limit := big.NewRat(int64(s.KKTP), 1); s.RemedialCapped && second.Cmp(limit) > 0 {
			second = limit
		}
		if second.Cmp(best) > 0 {
			best = second
		}
	}
	return best
}

func (s Settings) status(rounded *int) string {
	switch {
	case rounded == nil:
		return NoScore
	case *rounded < s.KKTP:
		return Remedial
	case s.EnrichmentMin != nil && *rounded >= *s.EnrichmentMin:
		return Enrichment
	}
	return Passed
}

// grade computes one student. assessments must be in day order, because ties between objectives go to the earliest.
func (s Settings) grade(studentID string, assessments []Assessment, cells map[string]cell) StudentGrade {
	g := StudentGrade{StudentID: studentID, Cells: map[string]GradeCell{}, MissingKinds: []string{}}
	sums, counts := map[string]*big.Rat{}, map[string]int64{}
	var best, worst *big.Rat
	for _, a := range assessments {
		c := cells[a.ID]
		value := s.effective(c, a)
		view := GradeCell{Score: points(c.score), Remedial: points(c.remedial), Excused: c.excused, Effective: truncated(value)}
		if value != nil {
			n := halfUp(value)
			view.Rounded = &n
			if sums[a.Kind] == nil {
				sums[a.Kind] = new(big.Rat)
			}
			sums[a.Kind].Add(sums[a.Kind], value)
			counts[a.Kind]++
			if a.Kind == Unit && a.Objective != "" {
				if best == nil || value.Cmp(best) > 0 {
					best, g.Strongest = value, a.Objective
				}
				if worst == nil || value.Cmp(worst) < 0 {
					worst, g.Weakest = value, a.Objective
				}
			}
		}
		g.Cells[a.ID] = view
	}
	// An objective counts as strong only when it reaches the KKTP, and as weak only when it does not.
	if best != nil && halfUp(best) < s.KKTP {
		g.Strongest = ""
	}
	if worst != nil && halfUp(worst) >= s.KKTP {
		g.Weakest = ""
	}
	g.Description = describe(g.Strongest, g.Weakest)

	total, used := new(big.Rat), int64(0)
	for _, kind := range kinds {
		weight := s.Weights.of(kind)
		if counts[kind] == 0 {
			if weight > 0 {
				g.MissingKinds = append(g.MissingKinds, kind)
			}
			continue
		}
		sums[kind].Quo(sums[kind], big.NewRat(counts[kind], 1))
		total.Add(total, scaled(sums[kind], weight))
		used += weight
	}
	for _, kind := range kinds {
		share := KindShare{Kind: kind, Weight: int(s.Weights.of(kind)), Count: int(counts[kind]), Average: truncated(sums[kind])}
		if used > 0 && counts[kind] > 0 {
			share.Share = *truncated(big.NewRat(int64(share.Weight)*100, used))
		}
		g.Kinds = append(g.Kinds, share)
	}
	switch {
	case used > 0:
		g.exact = total.Quo(total, big.NewRat(used, 1))
		n := halfUp(g.exact)
		g.Exact, g.Rounded = truncated(g.exact), &n
	case len(counts) > 0:
		g.Reason = reasonZeroWeight
	default:
		g.Reason = reasonNoScores
	}
	g.Status = s.status(g.Rounded)
	return g
}

func describe(strongest, weakest string) string {
	var parts []string
	if strongest != "" {
		parts = append(parts, "Menunjukkan penguasaan yang baik dalam "+strongest+".")
	}
	if weakest != "" {
		parts = append(parts, "Perlu bimbingan dalam "+weakest+".")
	}
	return strings.Join(parts, " ")
}

func (s Settings) stats(values []*big.Rat) Stats {
	values = slices.DeleteFunc(slices.Clone(values), func(v *big.Rat) bool { return v == nil })
	st := Stats{Count: len(values)}
	if st.Count == 0 {
		return st
	}
	count, sum, low, high := big.NewRat(int64(st.Count), 1), new(big.Rat), values[0], values[0]
	for _, v := range values {
		sum.Add(sum, v)
		if v.Cmp(low) < 0 {
			low = v
		}
		if v.Cmp(high) > 0 {
			high = v
		}
		n := halfUp(v)
		switch s.status(&n) {
		case Remedial:
			st.Remedial++
		case Enrichment:
			st.Enrichment++
			st.Passed++
		default:
			st.Passed++
		}
	}
	mean, squares := new(big.Rat).Quo(sum, count), new(big.Rat)
	for _, v := range values {
		d := new(big.Rat).Sub(v, mean)
		squares.Add(squares, d.Mul(d, d))
	}
	variance, _ := squares.Quo(squares, count).Float64()
	deviation := math.Round(math.Sqrt(variance)*100) / 100
	st.Mean, st.Min, st.Max, st.Deviation = rounded2(mean), truncated(low), truncated(high), &deviation
	st.PassRate = rounded2(big.NewRat(int64(st.Passed)*100, int64(st.Count)))
	return st
}
