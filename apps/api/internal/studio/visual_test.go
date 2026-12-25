package studio

import "testing"

const chainText = "Rantai makanan di padang rumput. Rumput dimakan kelinci. Ular memangsa kelinci. Elang memakan ular."

func chain(links ...visualLink) Visual {
	return Visual{Kind: "food_chain", Title: "Rantai makanan", links: links, Parts: []VisualPart{
		{ID: "snake", Detail: "Ular mendapat energi dari kelinci.", Evidence: "Ular memangsa kelinci."},
		{ID: "grass", Detail: "Rumput membuat makanannya sendiri.", Evidence: "Rumput dimakan kelinci."},
		{ID: "rabbit", Detail: "Kelinci memakan tumbuhan.", Evidence: "Rumput dimakan kelinci."},
	}}
}

func TestFoodChain(t *testing.T) {
	grass, rabbit := visualLink{"grass", "rabbit", "Rumput dimakan kelinci."}, visualLink{"rabbit", "snake", "Ular memangsa kelinci."}
	v := chain(rabbit, grass)
	if problem := v.check("Rantai makanan", chainText); problem != "" {
		t.Fatal(problem)
	}
	if v.Parts[0].ID != "grass" || v.Parts[1].ID != "rabbit" || v.Parts[2].ID != "snake" {
		t.Fatalf("%+v", v.Parts)
	}
	for name, links := range map[string][]visualLink{
		"missing link":   {grass},
		"wrong way":      {{"rabbit", "grass", "Rumput dimakan kelinci."}, rabbit},
		"invented quote": {grass, {"rabbit", "snake", "Ular memakan kelinci."}},
		"circle":         {grass, {"rabbit", "grass", "Rumput dimakan kelinci."}},
		"unrelated pair": {grass, {"rabbit", "snake", "Elang memakan ular."}},
	} {
		if v := chain(links...); v.check("Rantai makanan", chainText) == "" {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestVisualsNeedTheSource(t *testing.T) {
	leaf := "Daun menangkap cahaya matahari. Akar menyerap air dari tanah. Karbon dioksida masuk lewat stomata."
	steps := func(evidence string) []VisualStep {
		return []VisualStep{{Label: "Cahaya", Detail: "Daun menangkap cahaya.", Focus: "light", Evidence: "Daun menangkap cahaya matahari."}, {Label: "Gas", Detail: "Gas masuk.", Focus: "carbon", Evidence: evidence}}
	}
	part := func(id, evidence string) []VisualPart {
		return []VisualPart{{ID: id, Detail: "Penjelasan.", Evidence: evidence}}
	}
	for _, c := range []struct {
		name, title, text string
		v                 Visual
		ok                bool
	}{
		{"steps", "Fotosintesis", leaf, Visual{Kind: "photosynthesis", Title: "A", Steps: steps("Karbon dioksida masuk\nlewat  stomata.")}, true},
		{"a quote that is not there", "Fotosintesis", leaf, Visual{Kind: "photosynthesis", Title: "A", Steps: steps("Karbon dioksida keluar.")}, false},
		{"a quote about something else", "Fotosintesis", leaf, Visual{Kind: "photosynthesis", Title: "A", Steps: steps("Akar menyerap air dari tanah.")}, false},
		{"shape", "Bangun datar", "Persegi panjang punya empat sisi.", Visual{Kind: "geometry", Title: "A", Parts: part("rectangle", "Persegi panjang punya empat sisi.")}, true},
		{"rectangle as a square", "Bangun datar", "Persegi panjang punya empat sisi.", Visual{Kind: "geometry", Title: "A", Parts: part("square", "Persegi panjang punya empat sisi.")}, false},
		{"organ as a shape", "Sistem pernapasan", "Alveolus berbentuk bola kecil.", Visual{Kind: "geometry", Title: "A", Parts: part("sphere", "Alveolus berbentuk bola kecil.")}, false},
		{"no model for shapes", "Bangun ruang", "Kubus punya enam sisi.", Visual{Kind: unsupported}, false},
		{"no model for poems", "Puisi", "Puisi memiliki bait.", Visual{Kind: unsupported}, true},
		{"sun", "Tata Surya", "Planet mengelilingi Matahari.", Visual{Kind: "solar_system", Title: "A", Steps: []VisualStep{{Label: "Orbit", Detail: "Planet beredar.", Focus: "sun", Evidence: "Planet mengelilingi Matahari."}}}, true},
		{"earth in the middle without a source", "Tata Surya", "Planet mengelilingi Matahari.", Visual{Kind: "solar_system", Title: "A", Steps: []VisualStep{{Label: "Orbit", Detail: "Planet beredar.", Focus: "earth", Evidence: "Planet mengelilingi Matahari."}}}, false},
		{"clot", "Darah", "Trombosit menutup luka.", Visual{Kind: "blood_clot", Title: "A", evidence: "Trombosit menutup luka."}, true},
		{"other topic", "Energi", "Baterai menyimpan energi. Lampu memakai energi.", Visual{Kind: "circuit", Title: "A", Parts: append(part("battery", "Baterai menyimpan energi."), part("bulb", "Lampu memakai energi.")...)}, false},
		{"unknown", "A", "B", Visual{Kind: "video", Title: "A"}, false},
	} {
		if problem := c.v.check(c.title, c.text); (problem == "") != c.ok {
			t.Errorf("%s: %q", c.name, problem)
		}
		if c.name == "steps" && (c.v.Steps[0].Stoma || !c.v.Steps[1].Stoma) {
			t.Error("only the gas step is about stomata")
		}
	}
}

func TestAssembly(t *testing.T) {
	text := "Papan diletakkan di atas tumpuan."
	build := func(height, lift int) Visual {
		return Visual{Kind: "assembly", Title: "Tuas", Parts: []VisualPart{
			{ID: "tumpuan", Label: "Tumpuan", Detail: "Menahan papan.", Evidence: text, Shape: "wedge", Tone: "clay", At: []int{0, 0, 0}, Size: []int{40, 40, 30}, Spread: []int{0, 0, 0}},
			{ID: "papan", Label: "Papan", Detail: "Berputar di tumpuan.", Evidence: text, Shape: "slab", Tone: "sage", At: []int{0, 0, height}, Size: []int{160, 40, 8}, Spread: []int{0, 0, lift}},
		}}
	}
	for name, c := range map[string]struct {
		height, lift int
		ok           bool
	}{"touching": {30, 40, true}, "inside": {20, 40, false}, "moves through": {40, -80, false}, "does not come apart": {30, 0, false}} {
		v := build(c.height, c.lift)
		if problem := v.check("Pesawat sederhana", text); (problem == "") != c.ok {
			t.Errorf("%s: %q", name, problem)
		}
	}
}
