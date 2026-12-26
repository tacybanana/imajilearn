package portal

import (
	"slices"

	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

type StudentClue struct {
	Number int    `json:"number"`
	Down   bool   `json:"down"`
	Length int    `json:"length"`
	Clue   string `json:"clue"`
}

type StudentPanel struct {
	FrontTitle  string `json:"frontTitle"`
	FrontPrompt string `json:"frontPrompt"`
	InsideTitle string `json:"insideTitle"`
}

type StudentObservation struct {
	Objective string   `json:"objective"`
	Supplies  []string `json:"supplies"`
	Steps     []string `json:"steps"`
	Columns   []string `json:"columns"`
	Rows      int      `json:"rows"`
	Questions []string `json:"questions"`
}

// StudentWorksheet is what a student sees of a worksheet that is filled in on paper. Every field is copied by name,
// so answers, examples and notes for the teacher have no way in.
type StudentWorksheet struct {
	Type        string              `json:"type" enum:"crossword,foldable,matching,labeling,observation"`
	Instruction string              `json:"instruction"`
	WordBank    []string            `json:"wordBank" doc:"Urut abjad, kosong bila guru tidak menampilkannya"`
	Clues       []StudentClue       `json:"clues" doc:"Teka-teki silang"`
	Steps       []string            `json:"steps" doc:"Langkah melipat"`
	Panels      []StudentPanel      `json:"panels" doc:"Lipat-lipatan"`
	Left        []string            `json:"left" doc:"Menjodohkan"`
	Right       []string            `json:"right" doc:"Sudah diacak"`
	Title       string              `json:"title" doc:"Judul gambar yang dilabeli"`
	Caption     string              `json:"caption"`
	Labels      []string            `json:"labels" doc:"Petunjuk label, urut nomor"`
	Observation *StudentObservation `json:"observation"`
}

func worksheetFor(w studio.Worksheet, seed string) *StudentWorksheet {
	v := &StudentWorksheet{Type: w.Type, Instruction: w.Instruction, WordBank: []string{}, Clues: []StudentClue{}, Steps: []string{},
		Panels: []StudentPanel{}, Left: []string{}, Right: []string{}, Labels: []string{}}
	switch {
	case w.Crossword != nil:
		clues := map[string]string{}
		for _, e := range w.Crossword.Entries {
			clues[e.ID] = e.Clue
		}
		for _, word := range w.Crossword.Grid.Words {
			v.Clues = append(v.Clues, StudentClue{Number: word.Number, Down: word.Down, Length: len(word.Letters), Clue: clues[word.ID]})
			v.WordBank = append(v.WordBank, word.Letters)
		}
	case w.Foldable != nil:
		v.Steps = append(v.Steps, w.Foldable.Steps...)
		for _, p := range w.Foldable.Panels {
			v.Panels = append(v.Panels, StudentPanel{FrontTitle: p.FrontTitle, FrontPrompt: p.FrontPrompt, InsideTitle: p.InsideTitle})
		}
	case w.Matching != nil:
		for _, p := range w.Matching.Pairs {
			v.Left, v.Right = append(v.Left, p.Left), append(v.Right, p.Right)
		}
		random(seed+":matching").Shuffle(len(v.Right), func(i, j int) { v.Right[i], v.Right[j] = v.Right[j], v.Right[i] })
	case w.Labeling != nil:
		v.Title, v.Caption = w.Labeling.Title, w.Labeling.Caption
		for _, l := range w.Labeling.Labels {
			v.Labels, v.WordBank = append(v.Labels, l.Clue), append(v.WordBank, l.Answer)
		}
	case w.Observation != nil:
		o := w.Observation
		v.Observation = &StudentObservation{Objective: o.Objective, Supplies: append([]string{}, o.Supplies...), Steps: append([]string{}, o.Steps...),
			Columns: append([]string{}, o.Columns...), Rows: o.Rows, Questions: []string{}}
		for _, q := range o.Questions {
			v.Observation.Questions = append(v.Observation.Questions, q.Prompt)
		}
	}
	if !w.WordBank {
		v.WordBank = []string{}
	}
	slices.Sort(v.WordBank)
	return v
}
