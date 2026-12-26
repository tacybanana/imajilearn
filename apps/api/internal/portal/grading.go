package portal

import (
	"cmp"
	"crypto/sha256"
	"fmt"
	"math"
	"math/rand/v2"
	"regexp"
	"slices"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

const (
	multipleChoice = "multipleChoice"
	shortAnswer    = "shortAnswer"

	// weakPercent is where a question starts to need another look in class.
	weakPercent = 75
	hardestMost = 3
)

// Answer is what one student gave for one question.
type Answer struct {
	Option *int   `json:"option,omitempty" minimum:"0" maximum:"3" doc:"Urutan pilihan pada naskah asli, mulai 0"`
	Text   string `json:"text,omitempty" maxLength:"2000"`
}

func (a Answer) empty() bool { return a.Option == nil && strings.TrimSpace(a.Text) == "" }

func (a Answer) picked() int {
	if a.Option == nil {
		return -1
	}
	return *a.Option
}

// AnswerMark is the score of one answer. Null means that the teacher still has to look at it.
type AnswerMark struct {
	Score      *float64 `json:"score"`
	Auto       bool     `json:"auto"`
	Overridden bool     `json:"overridden" doc:"Guru mengganti skor otomatis"`
	Comment    string   `json:"comment"`
}

type (
	Answers     map[string]Answer
	AnswerMarks map[string]AnswerMark
)

func correctOption(q studio.ExamQuestion) int {
	if len(q.Answer) != 1 {
		return -1
	}
	return int(q.Answer[0]) - 'A'
}

var decimalComma = regexp.MustCompile(`(\d),(\d)`)

// plain makes spelling differences disappear that do not change an answer: case, spacing, outer punctuation and the decimal comma.
func plain(text string) string {
	text = strings.Join(strings.Fields(strings.ToLower(norm.NFKC.String(text))), " ")
	text = strings.TrimFunc(text, func(r rune) bool { return unicode.IsPunct(r) || unicode.IsSpace(r) })
	return decimalComma.ReplaceAllString(text, "$1.$2")
}

// shortKey is the longest answer that is compared by the computer. Longer ones have too many right wordings.
const shortKey = 100

func grade(questions []studio.ExamQuestion, answers Answers) AnswerMarks {
	marks := AnswerMarks{}
	for _, q := range questions {
		full, zero := q.Score, 0.0
		given := answers[q.ID]
		key := plain(q.Answer)
		var correct bool
		switch {
		case q.Form == multipleChoice:
			correct = given.picked() == correctOption(q)
		case q.Form == shortAnswer && key != "" && len([]rune(q.Answer)) <= shortKey:
			correct = plain(given.Text) == key
		default:
			marks[q.ID] = AnswerMark{}
			continue
		}
		mark := AnswerMark{Score: &zero, Auto: true}
		if correct {
			mark.Score = &full
		}
		marks[q.ID] = mark
	}
	return marks
}

// total adds the scores. It is complete once every question has one. Scores are halves, so the sums are exact.
func total(questions []studio.ExamQuestion, marks AnswerMarks) (score, most float64, complete bool) {
	complete = true
	for _, q := range questions {
		most += q.Score
		if s := marks[q.ID].Score; s != nil {
			score += *s
		} else {
			complete = false
		}
	}
	return score, most, complete
}

type MarkInput struct {
	Score   *float64 `json:"score" minimum:"0" maximum:"1000" multipleOf:"0.5"`
	Comment string   `json:"comment" maxLength:"300"`
}

// override puts what the teacher entered over the stored marks.
func override(questions []studio.ExamQuestion, marks AnswerMarks, in map[string]MarkInput) (AnswerMarks, error) {
	out := AnswerMarks{}
	for _, q := range questions {
		mark, given := marks[q.ID], in[q.ID]
		if _, ok := in[q.ID]; !ok || given.Score != nil && *given.Score > q.Score {
			return nil, httpx.FailField("marks."+q.ID, fmt.Sprintf("Isi skor 0 sampai %v.", q.Score))
		}
		if (mark.Score == nil) != (given.Score == nil) || mark.Score != nil && *mark.Score != *given.Score {
			mark.Overridden = mark.Auto
		}
		mark.Score, mark.Comment = given.Score, strings.TrimSpace(given.Comment)
		out[q.ID] = mark
	}
	return out, nil
}

// scale turns a score into hundredths of a gradebook column, rounding half up. Whole numbers keep it exact.
func scale(score, most float64, columnMax int) int64 {
	halves, all := int64(score*2), int64(most*2)
	return (2*halves*int64(columnMax)*100 + all) / (2 * all)
}

func random(seed string) *rand.Rand {
	return rand.New(rand.NewChaCha8(sha256.Sum256([]byte(seed))))
}

func seedOf(assignmentID, studentID string, attempt int) string {
	return fmt.Sprintf("%s:%s:%d", assignmentID, studentID, attempt)
}

type QuestionOption struct {
	Value int    `json:"value"`
	Text  string `json:"text"`
}

// StudentQuestion is the only form of a question that a student gets before the key may be shown.
type StudentQuestion struct {
	ID       string           `json:"id"`
	Number   int              `json:"number"`
	Form     string           `json:"form" enum:"multipleChoice,shortAnswer,essay"`
	Prompt   string           `json:"prompt"`
	Options  []QuestionOption `json:"options"`
	MaxScore float64          `json:"maxScore"`
}

// shuffled returns the same order for the same seed, so a reload never moves the questions of one attempt.
func shuffled(questions []studio.ExamQuestion, seed string) []studio.ExamQuestion {
	out := slices.Clone(questions)
	random(seed+":questions").Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	return out
}

func forStudent(questions []studio.ExamQuestion, seed string) []StudentQuestion {
	out := []StudentQuestion{}
	for i, q := range shuffled(questions, seed) {
		v := StudentQuestion{ID: q.ID, Number: i + 1, Form: q.Form, Prompt: q.Prompt, Options: []QuestionOption{}, MaxScore: q.Score}
		for n, text := range q.Options {
			v.Options = append(v.Options, QuestionOption{Value: n, Text: text})
		}
		random(seed+":"+q.ID).Shuffle(len(v.Options), func(i, j int) { v.Options[i], v.Options[j] = v.Options[j], v.Options[i] })
		out = append(out, v)
	}
	return out
}

// ReviewItem explains one question once the key may be shown. The rubric stays with the teacher.
type ReviewItem struct {
	ID          string   `json:"id"`
	Number      int      `json:"number"`
	Prompt      string   `json:"prompt"`
	Answer      string   `json:"answer" doc:"Kunci jawaban"`
	Explanation string   `json:"explanation"`
	Score       *float64 `json:"score"`
	Comment     string   `json:"comment"`
}

// review keeps the order in which the student saw the questions.
func review(questions []studio.ExamQuestion, marks AnswerMarks, seed string) []ReviewItem {
	out := []ReviewItem{}
	for i, q := range shuffled(questions, seed) {
		answer := q.Answer
		if n := correctOption(q); q.Form == multipleChoice && n >= 0 && n < len(q.Options) {
			answer = q.Options[n]
		}
		out = append(out, ReviewItem{ID: q.ID, Number: i + 1, Prompt: q.Prompt, Answer: answer, Explanation: q.Explanation, Score: marks[q.ID].Score, Comment: marks[q.ID].Comment})
	}
	return out
}

type Distractor struct {
	Letter  string `json:"letter"`
	Text    string `json:"text"`
	Count   int    `json:"count"`
	Percent int    `json:"percent"`
}

type QuestionAnalysis struct {
	Number         int         `json:"number"`
	Form           string      `json:"form" enum:"multipleChoice,shortAnswer,essay"`
	Prompt         string      `json:"prompt"`
	MaxScore       float64     `json:"maxScore"`
	Answered       int         `json:"answered"`
	Graded         int         `json:"graded"`
	Correct        int         `json:"correct" doc:"Jumlah siswa dengan skor penuh"`
	CorrectPercent *int        `json:"correctPercent" doc:"Null selama belum ada yang dinilai"`
	AverageScore   *float64    `json:"averageScore"`
	Hardest        bool        `json:"hardest" doc:"Termasuk tiga soal tersulit di bawah 75%"`
	Distractor     *Distractor `json:"distractor" doc:"Pilihan salah yang paling banyak dipilih"`
}

type Analysis struct {
	Students int                `json:"students"`
	Average  *float64           `json:"average" doc:"Rata-rata kelas dalam persen"`
	Items    []QuestionAnalysis `json:"items"`
}

func percent(part, whole int) int { return int(math.Round(float64(part) / float64(whole) * 100)) }

// analyze reads the latest attempt of every student.
func analyze(questions []studio.ExamQuestion, latest []Submission) Analysis {
	v := Analysis{Students: len(latest), Items: []QuestionAnalysis{}}
	if len(latest) == 0 {
		return v
	}
	sum := 0.0
	for _, s := range latest {
		if s.Score != nil {
			sum += *s.Score / *s.MaxScore * 100
		}
	}
	average := math.Round(sum/float64(len(latest))*10) / 10
	v.Average = &average
	for i, q := range questions {
		item := QuestionAnalysis{Number: i + 1, Form: q.Form, Prompt: q.Prompt, MaxScore: q.Score}
		scores, wrong := 0.0, make([]int, len(q.Options))
		for _, s := range latest {
			answer, score := s.Answers[q.ID], s.Marks[q.ID].Score
			if !answer.empty() {
				item.Answered++
			}
			if score == nil {
				continue
			}
			item.Graded++
			scores += *score
			if *score == q.Score {
				item.Correct++
			}
			if n := answer.picked(); n >= 0 && n < len(wrong) && n != correctOption(q) {
				wrong[n]++
			}
		}
		if item.Graded > 0 {
			share, mean := percent(item.Correct, item.Graded), math.Round(scores/float64(item.Graded)*100)/100
			item.CorrectPercent, item.AverageScore = &share, &mean
			if len(wrong) > 0 && slices.Max(wrong) > 0 {
				count := slices.Max(wrong)
				n := slices.Index(wrong, count)
				item.Distractor = &Distractor{Letter: string(rune('A' + n)), Text: q.Options[n], Count: count, Percent: percent(count, item.Graded)}
			}
		}
		v.Items = append(v.Items, item)
	}
	var weak []*QuestionAnalysis
	for i := range v.Items {
		if p := v.Items[i].CorrectPercent; p != nil && *p < weakPercent {
			weak = append(weak, &v.Items[i])
		}
	}
	slices.SortStableFunc(weak, func(a, b *QuestionAnalysis) int { return cmp.Compare(*a.CorrectPercent, *b.CorrectPercent) })
	for _, item := range weak[:min(len(weak), hardestMost)] {
		item.Hardest = true
	}
	return v
}
