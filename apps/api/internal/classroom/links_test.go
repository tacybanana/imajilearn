package classroom_test

import (
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

// documents makes one exam, one worksheet and one material for a teacher.
func documents(guru *apitest.Client, exam, worksheet, material string) {
	source := []any{map[string]any{"title": "Pecahan", "text": "Pecahan senilai punya nilai yang sama."}}
	guru.Post("/exams", map[string]any{"id": exam, "title": "Ulangan Pecahan", "subject": "Matematika", "grade": 4, "sources": source, "body": map[string]any{
		"type": "daily", "semester": 1, "minutes": 60, "difficulty": "mixed", "counts": map[string]any{"multipleChoice": 5, "shortAnswer": 0, "essay": 0}, "summary": "",
		"header": map[string]any{"school": "", "district": "", "subject": "", "grade": "", "semester": "", "minutes": ""}, "questions": []any{}}}).OK()
	guru.Post("/worksheets", map[string]any{"id": worksheet, "title": "LKPD Pecahan", "subject": "Matematika", "grade": 4, "sources": source, "body": map[string]any{
		"type": "matching", "difficulty": "mixed", "count": 4, "template": "", "illustrated": false, "wordBank": false, "instruction": "", "notes": "", "picture": ""}}).OK()
	guru.Upload("/materials", map[string]string{"id": material, "title": "Pecahan", "text": "Pecahan senilai punya nilai yang sama."}, "", nil).OK()
}

func TestScoresKnowTheirDocument(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	other := app.PaidGuru("Pak Lain", "lain@example.test")
	const exam, worksheet, material, foreign = "00000000-0000-4000-8000-0000000000a1", "00000000-0000-4000-8000-0000000000a2", "00000000-0000-4000-8000-0000000000a3", "00000000-0000-4000-8000-0000000000b1"
	documents(guru, exam, worksheet, material)
	documents(other, foreign, "00000000-0000-4000-8000-0000000000b2", "00000000-0000-4000-8000-0000000000b3")

	class := guru.Post("/classrooms", map[string]any{"name": "4A", "grade": 4, "academicYear": 2026}).OK().Str("id")
	subject := guru.Post("/subjects", map[string]any{"name": "Matematika"}).OK().Str("id")
	columns := "/classrooms/" + class + "/gradebooks/1/" + subject + "/assessments"
	column := func(document any) map[string]any {
		return map[string]any{"id": "00000000-0000-4000-8000-0000000000c1", "kind": "SUMATIF_LM", "title": "Pecahan", "objective": "Membandingkan pecahan", "maxScore": 100, "day": "2026-09-01", "documentId": document}
	}
	guru.Post(columns, column(foreign)).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post(columns, column(material)).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post(columns, column(exam)).OK().Is("assessments.0.documentId", exam).Is("assessments.0.documentKind", "exam")

	one := columns + "/00000000-0000-4000-8000-0000000000c1"
	change := func(version int, document any) map[string]any {
		body := column(document)
		delete(body, "id")
		body["version"] = version
		return body
	}
	guru.Do("PUT", one, change(1, foreign)).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Do("PUT", one, change(1, worksheet)).OK().Is("assessments.0.documentKind", "worksheet")

	// A deleted document leaves the link, and the column can still be edited.
	guru.Do("DELETE", "/worksheets/"+worksheet+"?version=1", nil).OK()
	guru.Do("PUT", one, change(2, worksheet)).OK().Is("assessments.0.documentId", worksheet).Is("assessments.0.documentKind", "")
	guru.Do("PUT", one, change(3, nil)).OK().Is("assessments.0.documentId", "")
	guru.Do("PUT", one, change(4, worksheet)).Fails(404, "DOCUMENT_NOT_FOUND")
}

func TestLessonsKnowWhatWasUsed(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	other := app.PaidGuru("Pak Lain", "lain@example.test")
	const exam, worksheet, material, foreign = "00000000-0000-4000-8000-0000000000a1", "00000000-0000-4000-8000-0000000000a2", "00000000-0000-4000-8000-0000000000a3", "00000000-0000-4000-8000-0000000000b3"
	documents(guru, exam, worksheet, material)
	documents(other, "00000000-0000-4000-8000-0000000000b1", "00000000-0000-4000-8000-0000000000b2", foreign)

	subject := guru.Post("/subjects", map[string]any{"name": "Matematika"}).OK().Str("id")
	slot := guru.Post("/schedule/slots", map[string]any{"academicYear": 2025, "semester": 2, "subjectId": subject, "className": "4A", "classroomId": nil, "weekday": 1, "start": 420, "end": 480}).OK().Str("id")
	path := "/schedule/slots/" + slot + "/sessions/2026-05-04"
	entry := func(version int, material, worksheet, exam any) map[string]any {
		return map[string]any{"version": version, "status": "TAUGHT", "reason": "", "topic": "Pecahan", "implementation": "", "reflection": "", "shareReflection": false,
			"materialId": material, "worksheetId": worksheet, "examId": exam}
	}
	save := func(log map[string]any) *apitest.Response { return guru.Do("PUT", path, map[string]any{"log": log}) }
	save(entry(0, foreign, nil, nil)).Fails(404, "MATERIAL_NOT_FOUND")
	save(entry(0, nil, exam, nil)).Fails(404, "DOCUMENT_NOT_FOUND")
	log := save(entry(0, material, worksheet, exam)).OK().Is("log.materialId", material).Is("log.worksheetId", worksheet).Is("log.examId", exam).Str("log.id")
	guru.Do("DELETE", "/materials/"+material+"?version=1", nil).OK()
	// The journal sends the links back unchanged, also when one of them leads nowhere by now.
	guru.Do("PUT", "/journal/"+log, entry(1, material, nil, exam)).OK().Is("materialId", material).Is("worksheetId", "").Is("examId", exam)
	guru.Do("PUT", "/journal/"+log, entry(2, foreign, nil, nil)).Fails(404, "MATERIAL_NOT_FOUND")
}
