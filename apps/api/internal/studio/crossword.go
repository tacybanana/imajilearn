package studio

import (
	"hash/fnv"
	"math/bits"
	"slices"
	"strings"

	"golang.org/x/text/unicode/norm"
)

const (
	gridSize     = 20
	shortestWord = 3
	longestWord  = 14
	// gridOrders and gridTries bound the search by steps and not by time, so the same words give the same puzzle on every machine.
	gridOrders = 8
	gridTries  = 2000
)

type CrosswordEntry struct {
	ID       string `json:"id" maxLength:"100"`
	Answer   string `json:"answer" maxLength:"40"`
	Clue     string `json:"clue" maxLength:"300"`
	Evidence string `json:"evidence" maxLength:"500" doc:"Kalimat materi yang membuktikan jawaban"`
}

type CrosswordWord struct {
	ID      string `json:"id"`
	Letters string `json:"letters"`
	Number  int    `json:"number"`
	Row     int    `json:"row"`
	Col     int    `json:"col"`
	Down    bool   `json:"down"`
}

type CrosswordLeftover struct {
	ID     string `json:"id"`
	Reason string `json:"reason" enum:"invalid,duplicate,noFit,limit"`
}

type CrosswordGrid struct {
	Width     int                 `json:"width"`
	Height    int                 `json:"height"`
	Words     []CrosswordWord     `json:"words" doc:"Urut nomor, mendatar lebih dulu"`
	Leftovers []CrosswordLeftover `json:"leftovers"`
}

// lettersOf is how an answer stands in the grid. It is empty when the answer has anything but letters.
func lettersOf(answer string) string {
	var out strings.Builder
	for _, r := range strings.ToUpper(norm.NFD.String(answer)) {
		switch {
		case r >= 'A' && r <= 'Z':
			out.WriteRune(r)
		case r >= 0x300 && r <= 0x36f, strings.ContainsRune(" -'’.\t\n", r):
		default:
			return ""
		}
	}
	return out.String()
}

type gridWord struct {
	id, letters string
}

// layCrossword places up to most words so that every word crosses another one.
func layCrossword(entries []CrosswordEntry, most, shortest, longest int) CrosswordGrid {
	out := CrosswordGrid{Words: []CrosswordWord{}, Leftovers: []CrosswordLeftover{}}
	reasons, seen := map[string]string{}, map[string]bool{}
	var words []gridWord
	for _, e := range entries {
		letters := lettersOf(e.Answer)
		switch {
		case len(letters) < shortest || len(letters) > longest:
			reasons[e.ID] = "invalid"
		case seen[letters]:
			reasons[e.ID] = "duplicate"
		default:
			seen[letters] = true
			words = append(words, gridWord{e.ID, letters})
		}
	}
	var best *gridTry
	for _, order := range wordOrders(words) {
		if try := layWords(order, most); best == nil || try.beats(best) {
			best = try
		}
	}
	placed := map[string]bool{}
	if best != nil {
		out.Width, out.Height = best.box.width(), best.box.height()
		out.Words = best.numbered()
		for _, w := range out.Words {
			placed[w.ID] = true
		}
	}
	for _, e := range entries {
		reason := reasons[e.ID]
		if reason == "" && !placed[e.ID] {
			if reason = "noFit"; len(placed) >= most {
				reason = "limit"
			}
		}
		if reason != "" {
			out.Leftovers = append(out.Leftovers, CrosswordLeftover{e.ID, reason})
		}
	}
	return out
}

// wordOrders starts once with the longest word, and then with each of the next ones and the rest shuffled.
func wordOrders(words []gridWord) [][]gridWord {
	if len(words) == 0 {
		return nil
	}
	base := slices.Clone(words)
	slices.SortFunc(base, func(a, b gridWord) int {
		if n := len(b.letters) - len(a.letters); n != 0 {
			return n
		}
		return strings.Compare(a.letters, b.letters)
	})
	h := fnv.New32a()
	for i, w := range base {
		if i > 0 {
			h.Write([]byte("|"))
		}
		h.Write([]byte(w.letters))
	}
	orders := [][]gridWord{base}
	for first := 1; first < min(gridOrders, len(base)); first++ {
		order := append([]gridWord{base[first]}, slices.Delete(slices.Clone(base), first, first+1)...)
		state := h.Sum32() ^ uint32(first)*2654435761
		for i := len(order) - 1; i > 1; i-- {
			// xorshift is enough here. Nobody has to be unable to guess the puzzle.
			state ^= bits.RotateLeft32(state, 13)*5 + 0xe6546b64
			j := 1 + int(state%uint32(i))
			order[i], order[j] = order[j], order[i]
		}
		orders = append(orders, order)
	}
	return orders
}

type gridBox struct{ top, left, bottom, right int }

func (b gridBox) width() int  { return b.right - b.left + 1 }
func (b gridBox) height() int { return b.bottom - b.top + 1 }

type gridCell struct {
	letter       byte
	across, down bool
}

type gridSpot struct {
	row, col int
	down     bool
	crossed  int
	box      gridBox
	score    int
}

type gridTry struct {
	// The first word starts in the middle, and no puzzle grows past gridSize in any direction.
	cells     [2*gridSize + 2][2*gridSize + 2]gridCell
	filled    [][2]int
	words     []CrosswordWord
	box       gridBox
	crossings int
	looks     int
}

func layWords(order []gridWord, most int) *gridTry {
	t := &gridTry{}
	first := order[0]
	t.place(first, gridSpot{row: gridSize, col: gridSize, box: gridBox{gridSize, gridSize, gridSize, gridSize + len(first.letters) - 1}})
	waiting := order[1:]
	// A second round helps words whose crossing came later.
	for range 2 {
		var again []gridWord
		for _, w := range waiting {
			if spot := t.bestSpot(w.letters); spot != nil && len(t.words) < most {
				t.place(w, *spot)
			} else {
				again = append(again, w)
			}
		}
		waiting = again
	}
	return t
}

func (t *gridTry) bestSpot(letters string) (best *gridSpot) {
	for i := range len(letters) {
		for _, at := range t.filled {
			cell := t.cells[at[0]][at[1]]
			if cell.letter != letters[i] || cell.across && cell.down {
				continue
			}
			if t.looks++; t.looks > gridTries {
				return best
			}
			row, col := at[0], at[1]-i
			if cell.across {
				row, col = at[0]-i, at[1]
			}
			if spot := t.fit(letters, row, col, cell.across); spot != nil && (best == nil || spot.score > best.score) {
				best = spot
			}
		}
	}
	return best
}

// fit returns nothing where the word would touch another one side by side, or leave the page.
func (t *gridTry) fit(letters string, row, col int, down bool) *gridSpot {
	dr, dc := 0, 1
	if down {
		dr, dc = 1, 0
	}
	last := len(letters) - 1
	box := gridBox{min(t.box.top, row), min(t.box.left, col), max(t.box.bottom, row+dr*last), max(t.box.right, col+dc*last)}
	if box.width() > gridSize || box.height() > gridSize {
		return nil
	}
	if t.at(row-dr, col-dc).letter != 0 || t.at(row+dr*(last+1), col+dc*(last+1)).letter != 0 {
		return nil
	}
	crossed := 0
	for k := range len(letters) {
		r, c := row+dr*k, col+dc*k
		cell := t.at(r, c)
		if cell.letter != 0 {
			if cell.letter != letters[k] || down && cell.down || !down && cell.across {
				return nil
			}
			crossed++
		} else if t.at(r+dc, c+dr).letter != 0 || t.at(r-dc, c-dr).letter != 0 {
			return nil
		}
	}
	grown := box.width()*box.height() - t.box.width()*t.box.height()
	uneven := max(box.width()-box.height(), box.height()-box.width())
	return &gridSpot{row, col, down, crossed, box, crossed*1000 - grown*4 - uneven*3}
}

func (t *gridTry) at(row, col int) gridCell {
	if row < 0 || col < 0 || row >= len(t.cells) || col >= len(t.cells) {
		return gridCell{}
	}
	return t.cells[row][col]
}

func (t *gridTry) place(w gridWord, spot gridSpot) {
	for k := range len(w.letters) {
		r, c := spot.row, spot.col+k
		if spot.down {
			r, c = spot.row+k, spot.col
		}
		cell := &t.cells[r][c]
		if cell.letter == 0 {
			cell.letter = w.letters[k]
			t.filled = append(t.filled, [2]int{r, c})
		}
		cell.down = cell.down || spot.down
		cell.across = cell.across || !spot.down
	}
	t.box = spot.box
	t.crossings += spot.crossed
	t.words = append(t.words, CrosswordWord{ID: w.id, Letters: w.letters, Row: spot.row, Col: spot.col, Down: spot.down})
}

// beats prefers more words, then more crossings, then a squarer and a smaller grid.
func (t *gridTry) beats(o *gridTry) bool {
	rank := func(t *gridTry) []int {
		w, h := t.box.width(), t.box.height()
		return []int{len(t.words), t.crossings, -max(w-h, h-w), -w * h}
	}
	return slices.Compare(rank(t), rank(o)) > 0
}

// numbered moves the words to the corner of the grid and counts their first cells row by row.
func (t *gridTry) numbered() []CrosswordWord {
	words := slices.Clone(t.words)
	for i := range words {
		words[i].Row -= t.box.top
		words[i].Col -= t.box.left
	}
	slices.SortFunc(words, func(a, b CrosswordWord) int {
		switch {
		case a.Row != b.Row:
			return a.Row - b.Row
		case a.Col != b.Col:
			return a.Col - b.Col
		case b.Down:
			return -1
		}
		return 1
	})
	for i := range words {
		words[i].Number = 1
		if i > 0 {
			words[i].Number = words[i-1].Number
			if words[i].Row != words[i-1].Row || words[i].Col != words[i-1].Col {
				words[i].Number++
			}
		}
	}
	return words
}
