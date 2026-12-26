export interface paths {
    "/api/v1/attendance/claims": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Siswa mencatat Hadir lewat QR sesi */
        post: operations["claimAttendance"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/google/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kembali dari Google */
        get: operations["googleCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/google/link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Akun yang menunggu bukti kepemilikan */
        get: operations["getGoogleLink"];
        put?: never;
        /** Hubungkan Google setelah kata sandi benar */
        post: operations["confirmGoogleLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/google/pwa/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kembali dari Google */
        get: operations["googlePwaCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/google/school/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kembali dari Google */
        get: operations["googleSchoolCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/google/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Mulai masuk dengan Google */
        get: operations["startGoogle"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Masuk dengan email dan kata sandi */
        post: operations["login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Keluar dari perangkat ini */
        post: operations["logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/forgot": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Kirim tautan atur ulang kata sandi */
        post: operations["forgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Buat kata sandi baru dari tautan email */
        post: operations["resetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Daftar dengan email dan kirim tautan verifikasi */
        post: operations["register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Aktifkan akun dari tautan email */
        post: operations["verifyEmail"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/verification/resend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Kirim ulang tautan verifikasi dari browser pendaftar */
        post: operations["resendVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kelas pribadi guru */
        get: operations["listClassrooms"];
        put?: never;
        /** Buat kelas pribadi */
        post: operations["createClassroom"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kelas pribadi beserta siswanya */
        get: operations["getClassroom"];
        /** Ubah nama atau tingkat kelas */
        put: operations["updateClassroom"];
        post?: never;
        /** Hapus kelas beserta siswa, nilai, absensi, dan catatannya */
        delete: operations["deleteClassroom"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Bagikan soal, LKPD, atau materi ke kelas */
        post: operations["shareAssignment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments/{assignmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kemajuan siswa, jawaban, dan analisis soal */
        get: operations["getAssignment"];
        put?: never;
        post?: never;
        /** Hapus tugas yang belum dijawab siapa pun */
        delete: operations["deleteAssignment"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments/{assignmentId}/approval": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Setujui skor dan masukkan ke Buku Nilai. Yang sudah disetujui dilewati */
        post: operations["approveSubmissions"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments/{assignmentId}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Tutup, buka lagi, atau arsipkan tugas */
        put: operations["setAssignmentStatus"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/marks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Simpan skor dan catatan guru. Buku Nilai baru berubah setelah disetujui */
        put: operations["gradeSubmission"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/resolution": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Pilih nilai tugas atau nilai di Buku Nilai saat keduanya berbeda */
        put: operations["resolveScoreConflict"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/attendance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Rekap absensi per bulan atau semester */
        get: operations["getAttendanceSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/attendance/{day}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Absensi kelas pada satu tanggal */
        get: operations["getAttendanceSheet"];
        /** Simpan absensi satu tanggal */
        put: operations["saveAttendanceSheet"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Semua buku nilai satu kelas dalam satu semester */
        get: operations["listGradebooks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Excel semua mapel satu kelas */
        get: operations["exportClassroom"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Buku nilai satu mapel */
        get: operations["getGradebook"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tambah kolom penilaian */
        post: operations["createGradeColumn"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments/{assessmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah kolom penilaian. Jenisnya tetap */
        put: operations["updateGradeColumn"];
        post?: never;
        /** Hapus kolom beserta nilainya */
        delete: operations["deleteGradeColumn"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments/{assessmentId}/scores": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Simpan nilai satu kolom */
        put: operations["saveScores"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/descriptions/{studentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Tulis sendiri deskripsi capaian siswa */
        put: operations["updateScoreDescription"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Excel satu mapel */
        get: operations["exportGradebook"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Hitung nilai yang sedang diketik tanpa menyimpannya */
        post: operations["previewGrades"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah KKTP, bobot, pengayaan, dan batas remedial */
        put: operations["updateGradeSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catatan siswa, terbaru dulu, paling banyak 200 */
        get: operations["listStudentNotes"];
        put?: never;
        /** Tambah catatan siswa */
        post: operations["createStudentNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/notes/recap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Perkembangan P5 dan catatan terbaru per siswa */
        get: operations["getNoteRecap"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/notes/{noteId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah catatan siswa */
        put: operations["updateStudentNote"];
        post?: never;
        /** Hapus catatan siswa */
        delete: operations["deleteStudentNote"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/portal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ruang Kelas beserta tugasnya */
        get: operations["getRoom"];
        /** Buka atau tutup Ruang Kelas. Menutup tidak butuh paket */
        put: operations["openPortal"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/portal/code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ganti kode. Kode dan tautan lama langsung berhenti */
        post: operations["changePortalCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/portal/locks/{studentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Buka PIN yang terkunci karena salah berulang kali */
        delete: operations["unlockPin"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/portal/pins": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Terbitkan kartu PIN siswa */
        post: operations["issuePins"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/portal/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Keluarkan semua siswa dari semua perangkat, juga tanpa paket */
        delete: operations["signOutStudents"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/roll-numbers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Tukar No. absen sekaligus */
        put: operations["renumberStudents"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/students": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tambah atau impor siswa */
        post: operations["addStudents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/classrooms/{id}/students/{studentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah siswa atau tandai keluar */
        put: operations["updateStudent"];
        post?: never;
        /** Hapus siswa yang belum punya catatan apa pun */
        delete: operations["deleteStudent"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/exams": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pustaka, terbaru lebih dulu */
        get: operations["listExams"];
        put?: never;
        /** Siapkan dokumen dari materi atau teks. Permintaan ulang dengan ID yang sama tidak membuat dokumen kedua */
        post: operations["createExam"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/exams/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Satu dokumen beserta isinya */
        get: operations["getExam"];
        /** Simpan perubahan guru */
        put: operations["updateExam"];
        post?: never;
        /** Hapus dokumen */
        delete: operations["deleteExam"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/exams/{id}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duplikat dokumen */
        post: operations["copyExam"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/exams/{id}/generation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Isi dokumen dengan AI */
        post: operations["generateExam"];
        /** Hentikan pembuatan. Bagian yang sudah jadi tetap ada */
        delete: operations["stopExam"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kesiapan API dan database */
        get: operations["getHealth"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations/claim": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Setujui kebijakan data dan bergabung */
        post: operations["claimInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Lihat sekolah dan peran sebelum menerima undangan */
        post: operations["previewInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invoices/{id}/simulated-payment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tandai tagihan simulasi sebagai dibayar */
        post: operations["simulatePayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/journal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jurnal mengajar satu bulan */
        get: operations["getJournal"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/journal/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Excel jurnal mengajar satu bulan */
        get: operations["exportJournal"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/journal/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah jurnal yang sudah ada */
        put: operations["updateTeachingLog"];
        post?: never;
        /** Hapus jurnal. Absensinya tetap ada */
        delete: operations["deleteTeachingLog"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/lesson-plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pustaka, terbaru lebih dulu */
        get: operations["listLessonPlans"];
        put?: never;
        /** Siapkan dokumen dari materi atau teks. Permintaan ulang dengan ID yang sama tidak membuat dokumen kedua */
        post: operations["createLessonPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/lesson-plans/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Satu dokumen beserta isinya */
        get: operations["getLessonPlan"];
        /** Simpan perubahan guru */
        put: operations["updateLessonPlan"];
        post?: never;
        /** Hapus dokumen */
        delete: operations["deleteLessonPlan"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/lesson-plans/{id}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duplikat dokumen */
        post: operations["copyLessonPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/lesson-plans/{id}/generation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Isi dokumen dengan AI */
        post: operations["generateLessonPlan"];
        /** Hentikan pembuatan. Bagian yang sudah jadi tetap ada */
        delete: operations["stopLessonPlan"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/materials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Semua materi guru, yang disematkan lebih dulu */
        get: operations["listMaterials"];
        put?: never;
        /** Simpan materi dari PDF, TXT, atau teks */
        post: operations["createMaterial"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/materials/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Satu materi beserta teks dan babnya */
        get: operations["getMaterial"];
        /** Pindahkan, sematkan, atau arsipkan materi */
        put: operations["updateMaterial"];
        post?: never;
        /** Hapus materi beserta medianya */
        delete: operations["deleteMaterial"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/materials/{id}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Unduh file asli */
        get: operations["downloadMaterial"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/materials/{id}/pages/{page}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Gambar satu halaman PDF */
        get: operations["previewMaterialPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Akun yang sedang masuk */
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Ubah profil */
        patch: operations["updateMe"];
        trace?: never;
    };
    "/api/v1/me/google": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mulai menghubungkan Google setelah kata sandi benar */
        post: operations["connectGoogle"];
        /** Lepas akun Google */
        delete: operations["unlinkGoogle"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ganti kata sandi dan akhiri sesi lain */
        post: operations["changePassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Draf dan riwayat satu jenis media */
        get: operations["listMedia"];
        put?: never;
        /** Siapkan draf untuk materi dan halaman yang dipilih */
        post: operations["draftMedia"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Isi media, atau kemajuannya selama dibuat */
        get: operations["getMedia"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{id}/generation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mulai membuat media. Permintaan ulang tidak membuatnya dua kali */
        post: operations["generateMedia"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{id}/pictures/{position}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Gambar satu bagian */
        get: operations["getMediaPicture"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{id}/pictures/{position}/redraw": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Buat ulang satu gambar. Gambar lama tetap tampil sampai gantinya selesai */
        post: operations["redrawMediaPicture"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/media/{id}/songs/{number}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Rekaman satu versi lagu. Mendukung permintaan sebagian */
        get: operations["getMediaSong"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Paket Guru dan akses dari sekolah */
        get: operations["getPlan"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/plan/invoices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Buat tagihan Paket Guru */
        post: operations["checkoutPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pendapatan, paket, dan pemakaian AI bulan ini */
        get: operations["getPlatform"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/ai-balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Saldo kredit Kie.ai saat ini */
        get: operations["getAIBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/npsn-proofs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Bukti NPSN yang menunggu, terlama lebih dulu */
        get: operations["listNpsnProofs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/npsn-proofs/{id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Setujui atau tolak bukti NPSN. Berkasnya langsung dihapus */
        post: operations["decideNpsnProof"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/npsn-proofs/{id}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Unduh bukti NPSN satu sekolah */
        get: operations["downloadNpsnProof"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/schools": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Paket dan batas per sekolah, tanpa isi sekolah */
        get: operations["listPlatformSchools"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/schools/{id}/limits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Atur batas staf dan AI satu sekolah. Anggota yang ada tidak dikeluarkan */
        put: operations["updateSchoolLimits"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/schools/{id}/npsn-verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Cabut verifikasi NPSN, misalnya setelah sengketa */
        delete: operations["revokeNpsn"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/platform/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Atur batas AI Guru mandiri dan tarif perkiraan */
        put: operations["updatePlatformSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rooms/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Daftar nama pendek untuk memilih diri sendiri */
        get: operations["getRoster"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rooms/{code}/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Masuk dengan nama dan PIN */
        post: operations["signInStudent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jadwal mengajar pribadi satu semester */
        get: operations["getSchedule"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schedule/slots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tambah jadwal */
        post: operations["createSlot"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schedule/slots/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah jadwal atau tautan kelasnya */
        put: operations["updateSlot"];
        post?: never;
        /** Hapus jadwal yang belum punya jurnal */
        delete: operations["deleteSlot"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schedule/slots/{id}/sessions/{day}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jurnal dan absensi untuk satu jam mengajar */
        get: operations["getSession"];
        /** Simpan jurnal dan absensi sekaligus */
        put: operations["saveSession"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Sekolah tempat akun ini bergabung */
        get: operations["getSchool"];
        /** Ubah profil sekolah */
        put: operations["updateSchool"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/archive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Unduh arsip kelas resmi, juga selama masa unduh */
        get: operations["downloadArchive"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kelas resmi yang boleh dibuka */
        get: operations["listOfficialClasses"];
        put?: never;
        /** Buat kelas resmi pada tahun ajaran aktif */
        post: operations["createOfficialClass"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Kelas resmi dan daftar siswanya */
        get: operations["getOfficialClass"];
        /** Ubah nama dan guru kelas */
        put: operations["updateOfficialClass"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/assessments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Nilai kelas resmi */
        get: operations["listAssessments"];
        put?: never;
        /** Catat penilaian kelas resmi */
        post: operations["createAssessment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/assessments/{assessmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah penilaian kelas resmi */
        put: operations["updateAssessment"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/attendance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Presensi kelas pada satu tanggal */
        get: operations["getAttendance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/attendance/scans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Catat Hadir dari kartu siswa saat pelajaran berlangsung */
        post: operations["scanAttendanceCard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/attendance/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Buka QR sesi. QR sebelumnya langsung gugur */
        post: operations["openAttendanceSession"];
        /** Tutup QR sesi */
        delete: operations["closeAttendanceSession"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/attendance/{day}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Isi presensi manual */
        put: operations["saveAttendance"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/cards": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Siapkan kartu presensi untuk dicetak */
        post: operations["printAttendanceCards"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/journals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jurnal kelas resmi */
        get: operations["listJournals"];
        put?: never;
        /** Tulis jurnal kelas resmi */
        post: operations["createJournal"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/journals/{journalId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah jurnal kelas resmi */
        put: operations["updateJournal"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/students": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tambah siswa ke kelas resmi */
        post: operations["addOfficialStudents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/classes/{id}/students/{studentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ubah data siswa atau nonaktifkan */
        put: operations["updateOfficialStudent"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/consent": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Setujui kebijakan data sekolah yang berlaku */
        post: operations["consentToSchool"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Undangan staf */
        get: operations["listInvitations"];
        put?: never;
        /** Undang staf lewat email atau tautan */
        post: operations["createInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/invitations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Cabut undangan */
        delete: operations["revokeInvitation"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/invitations/{id}/renewal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ganti tautan undangan dan mulai lagi tujuh hari */
        post: operations["renewInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/lesson-records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jurnal kelas resmi dan refleksi yang dibuka gurunya */
        get: operations["listLessonRecords"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pustaka bersama sekolah, terbaru lebih dulu */
        get: operations["listLibrary"];
        put?: never;
        /** Bagikan salinan perangkat sendiri ke pustaka sekolah */
        post: operations["publishToLibrary"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/library/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Isi satu perangkat di pustaka */
        get: operations["getLibraryItem"];
        put?: never;
        post?: never;
        /** Cabut dari pustaka. Salinan yang sudah diambil tetap ada */
        delete: operations["revokeLibraryItem"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/library/{id}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Salin perangkat ke akun sendiri */
        post: operations["copyLibraryItem"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/library/{id}/files/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Gambar perangkat di pustaka */
        get: operations["getLibraryFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Staf aktif sekolah */
        get: operations["listMembers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/members/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Keluarkan anggota */
        delete: operations["removeMember"];
        options?: never;
        head?: never;
        /** Ubah peran anggota */
        patch: operations["updateMember"];
        trace?: never;
    };
    "/api/v1/school/membership": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Keluar dari sekolah */
        delete: operations["leaveSchool"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catatan supervisi. Draf hanya terlihat penulisnya */
        get: operations["listNotes"];
        put?: never;
        /** Simpan catatan supervisi sebagai draf */
        post: operations["draftNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/notes/{id}/acknowledgement": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tandai catatan sudah dibaca, dengan tanggapan bila perlu */
        post: operations["acknowledgeNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/notes/{id}/share": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Bagikan draf ke gurunya. Setelah itu isinya terkunci */
        post: operations["shareNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/npsn-proof": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Kirim bukti NPSN berupa PDF, JPG, atau PNG hingga 5 MB. Bukti lama diganti */
        post: operations["submitNpsnProof"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Angka sekolah dalam satu semester, tanpa nama siswa */
        get: operations["getOverview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Paket dan tagihan sekolah */
        get: operations["getSchoolPlan"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/plan/invoices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Buat tagihan paket sekolah */
        post: operations["checkoutSchoolPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Laporan sekolah. Selama masa unduh hanya yang terkunci */
        get: operations["listReports"];
        put?: never;
        /** Buat draf laporan semester */
        post: operations["createReport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/reports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Satu laporan beserta angkanya */
        get: operations["getReport"];
        /** Ubah judul atau catatan draf */
        put: operations["updateReport"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/reports/{id}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Unduh laporan terkunci */
        get: operations["exportReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/reports/{id}/lock": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Kunci laporan. Angkanya tidak berubah lagi */
        post: operations["lockReport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/submissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Perangkat yang diajukan. Guru hanya melihat miliknya */
        get: operations["listSubmissions"];
        put?: never;
        /** Ajukan salinan perangkat milik sendiri ke sekolah */
        post: operations["submitWork"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/submissions/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Isi satu pengajuan */
        get: operations["getSubmission"];
        put?: never;
        post?: never;
        /** Tarik pengajuan sendiri. Sekolah tidak dapat membukanya lagi */
        delete: operations["withdrawSubmission"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/submissions/{id}/files/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Gambar atau rekaman dalam pengajuan */
        get: operations["getSubmissionFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/timetable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Jadwal terbit. Guru hanya menerima pelajarannya sendiri */
        get: operations["getTimetable"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/timetable/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Draf jadwal semester aktif beserta benturannya */
        get: operations["getTimetableDraft"];
        /** Simpan seluruh draf jadwal */
        put: operations["saveTimetableDraft"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/school/timetable/publication": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Terbitkan draf jadwal */
        post: operations["publishTimetable"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/schools": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Daftarkan sekolah dan jadi admin pertama */
        post: operations["createSchool"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/assignments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tugas dan materi untuk siswa yang masuk */
        get: operations["listStudentTasks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/assignments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Isi satu tugas dan hasil siswa sendiri */
        get: operations["getStudentTask"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/assignments/{id}/attempts/{attempt}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Kirim jawaban atau tandai selesai. Kiriman ulang yang sama tidak dihitung dua kali */
        put: operations["submitAttempt"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/assignments/{id}/media/{mediaId}/pictures/{position}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Gambar satu bagian media yang dibagikan */
        get: operations["getStudentPicture"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/assignments/{id}/media/{mediaId}/songs/{number}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Rekaman satu versi lagu yang dibagikan */
        get: operations["getStudentSong"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/student/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Siswa yang sedang masuk */
        get: operations["getStudentSession"];
        put?: never;
        post?: never;
        /** Keluar dari perangkat ini */
        delete: operations["signOutStudent"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/subjects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Mapel milik guru */
        get: operations["listSubjects"];
        put?: never;
        /** Tambah mapel */
        post: operations["createSubject"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/subjects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Ganti nama mapel */
        put: operations["renameSubject"];
        post?: never;
        /** Hapus mapel yang belum dipakai */
        delete: operations["deleteSubject"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pustaka, terbaru lebih dulu */
        get: operations["listWorksheets"];
        put?: never;
        /** Siapkan dokumen dari materi atau teks. Permintaan ulang dengan ID yang sama tidak membuat dokumen kedua */
        post: operations["createWorksheet"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets/crossword": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Susun kotak teka-teki dari daftar kata tanpa menyimpannya */
        post: operations["previewCrossword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Satu dokumen beserta isinya */
        get: operations["getWorksheet"];
        /** Simpan perubahan guru */
        put: operations["updateWorksheet"];
        post?: never;
        /** Hapus dokumen */
        delete: operations["deleteWorksheet"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets/{id}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duplikat dokumen */
        post: operations["copyWorksheet"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets/{id}/generation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Isi dokumen dengan AI */
        post: operations["generateWorksheet"];
        /** Hentikan pembuatan. Bagian yang sudah jadi tetap ada */
        delete: operations["stopWorksheet"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/worksheets/{id}/picture": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Sampul atau gambar yang dilabeli */
        get: operations["getWorksheetPicture"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        Analysis: {
            /**
             * Format: double
             * @description Rata-rata kelas dalam persen
             */
            average: number | null;
            items: components["schemas"]["QuestionAnalysis"][];
            /** Format: int64 */
            students: number;
        };
        Answer: {
            /**
             * Format: int64
             * @description Urutan pilihan pada naskah asli, mulai 0
             */
            option?: number;
            text?: string;
        };
        AnswerMark: {
            auto: boolean;
            comment: string;
            /** @description Guru mengganti skor otomatis */
            overridden: boolean;
            /** Format: double */
            score: number | null;
        };
        Approval: {
            /** Format: int64 */
            approved: number;
            assignment: components["schemas"]["AssignmentDetail"];
            /**
             * Format: int64
             * @description Disetujui, tetapi buku nilai sudah berisi nilai lain
             */
            conflicts: number;
        };
        ApprovalInputBody: {
            /** @description Kosong berarti semua yang siap */
            submissionIds: string[];
        };
        Assessment: {
            /** Format: date */
            day: string;
            /** Format: uuid */
            documentId: string | null;
            /** @enum {string} */
            documentKind: "" | "exam" | "worksheet";
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "FORMATIF" | "TUGAS_LKPD" | "SUMATIF_LM" | "PTS" | "PAS";
            /** Format: int64 */
            maxScore: number;
            objective: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        AssessmentBody: {
            /** Format: date */
            day: string;
            scores: components["schemas"]["OfficialScore"][];
            title: string;
        };
        AssessmentCreateInputBody: {
            /** Format: date */
            day: string;
            /** Format: uuid */
            documentId: string | null;
            /**
             * Format: uuid
             * @description Dibuat klien, sehingga kiriman ulang tidak menambah kolom kedua
             */
            id: string;
            /** @enum {string} */
            kind: "FORMATIF" | "TUGAS_LKPD" | "SUMATIF_LM" | "PTS" | "PAS";
            /** Format: int64 */
            maxScore: number;
            objective: string;
            title: string;
        };
        AssessmentList: {
            items: components["schemas"]["OfficialAssessment"][];
        };
        AssessmentStats: {
            /** Format: uuid */
            assessmentId: string;
            /** Format: int64 */
            count: number;
            /** Format: double */
            deviation: number | null;
            /** Format: int64 */
            enrichment: number;
            /** Format: double */
            max: number | null;
            /** Format: double */
            mean: number | null;
            /** Format: double */
            min: number | null;
            /** Format: double */
            passRate: number | null;
            /**
             * Format: int64
             * @description Termasuk pengayaan
             */
            passed: number;
            /** Format: int64 */
            remedial: number;
        };
        AssessmentUpdateInputBody: {
            /** Format: date */
            day: string;
            scores: components["schemas"]["OfficialScore"][];
            title: string;
            /** Format: int64 */
            version: number;
        };
        AssessmentUpdateInputBody1: {
            /** Format: date */
            day: string;
            /** Format: uuid */
            documentId: string | null;
            /** @enum {string} */
            kind: "FORMATIF" | "TUGAS_LKPD" | "SUMATIF_LM" | "PTS" | "PAS";
            /** Format: int64 */
            maxScore: number;
            objective: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        Assignment: {
            /** Format: date-time */
            dueAt: string | null;
            /** Format: uuid */
            id: string;
            instructions: string;
            /** @enum {string} */
            mode: "BACA" | "LATIHAN" | "NILAI";
            /** @enum {string} */
            source: "EXAM" | "LKPD" | "MATERIAL";
            /** @enum {string} */
            status: "PUBLISHED" | "CLOSED" | "ARCHIVED";
            /**
             * Format: int64
             * @description Semua jawaban yang masuk
             */
            submissions: number;
            title: string;
        };
        AssignmentCounts: {
            /** Format: int64 */
            approved: number;
            /** Format: int64 */
            needsReview: number;
            /**
             * Format: int64
             * @description Siap disetujui
             */
            ready: number;
            /** Format: int64 */
            submitted: number;
        };
        AssignmentDetail: {
            /** @description Hanya untuk ujian */
            analysis: components["schemas"]["Analysis"];
            /** @description Null pada mode NILAI berarti kolomnya sudah dihapus */
            column: components["schemas"]["ColumnInfo"];
            counts: components["schemas"]["AssignmentCounts"];
            /** Format: date-time */
            dueAt: string | null;
            /** Format: uuid */
            id: string;
            instructions: string;
            /** @enum {string} */
            mode: "BACA" | "LATIHAN" | "NILAI";
            /** @description Naskah lengkap beserta kunci, hanya untuk guru */
            questions: components["schemas"]["ExamQuestion"][];
            /** @description Siswa aktif, urut nomor absen */
            rows: components["schemas"]["AssignmentRow"][];
            /** @enum {string} */
            source: "EXAM" | "LKPD" | "MATERIAL";
            /** @enum {string} */
            status: "PUBLISHED" | "CLOSED" | "ARCHIVED";
            /**
             * Format: int64
             * @description Semua jawaban yang masuk
             */
            submissions: number;
            title: string;
        };
        AssignmentInput: {
            allowLate: boolean;
            /** @description Wajib untuk mode NILAI */
            column?: components["schemas"]["ColumnTarget"];
            /** Format: date-time */
            dueAt: string | null;
            /**
             * Format: uuid
             * @description Dibuat klien, sehingga kiriman ulang tidak membagikan dua kali
             */
            id: string;
            instructions: string;
            /**
             * Format: int64
             * @description Selain latihan selalu satu kali
             */
            maxAttempts: number;
            /**
             * Format: uuid
             * @description Media yang dipilih untuk jenisnya. Selain itu dipakai yang terbaru
             */
            mediaId?: string;
            /** @description Hanya untuk materi */
            mediaKinds: ("reading" | "slides" | "song" | "visual")[];
            /** @enum {string} */
            mode: "BACA" | "LATIHAN" | "NILAI";
            /** @enum {string} */
            place: "KELAS" | "RUMAH";
            /**
             * @description Kapan kunci dan pembahasan tampil
             * @enum {string}
             */
            reveal: "SETELAH_KIRIM" | "SETELAH_TENGGAT" | "SETELAH_APPROVE" | "TIDAK";
            /** @enum {string} */
            source: "EXAM" | "LKPD" | "MATERIAL";
            /** Format: uuid */
            sourceId: string;
            title: string;
        };
        AssignmentRow: {
            name: string;
            /** Format: int64 */
            rollNumber: number;
            /** Format: uuid */
            studentId: string;
            /** @description Percobaan terakhir */
            submission: components["schemas"]["Submission"];
        };
        Attachment: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "worksheet" | "exam";
            /** @description Diisi server */
            title: string;
        };
        AttemptInputBody: {
            /** @description Menurut id soal. Kosong untuk materi dan LKPD */
            answers: {
                [key: string]: components["schemas"]["Answer"];
            };
            /**
             * Format: uuid
             * @description Siswa yang mengerjakan, karena perangkat bisa dipakai bergantian
             */
            studentId: string;
        };
        AttemptResult: {
            /** Format: int64 */
            attempt: number;
            /**
             * Format: double
             * @description Nilai yang disetujui guru
             */
            finalScore: number | null;
            late: boolean;
            /** Format: double */
            maxScore: number | null;
            /** @description Pembahasan, kosong selama belum boleh tampil */
            review: components["schemas"]["ReviewItem"][];
            /**
             * Format: double
             * @description Null selama guru belum menampilkannya
             */
            score: number | null;
            /** @enum {string} */
            status: "COMPLETED" | "AUTO_GRADED" | "NEEDS_REVIEW" | "REVIEWED" | "APPROVED" | "REGRADE_PENDING";
            /** Format: date-time */
            submittedAt: string;
        };
        AttendanceCard: {
            /** @description Isi QR kartu untuk dipindai guru */
            card: string;
            name: string;
            /** @description Kode pribadi yang diketik siswa pada QR sesi */
            pass: string;
            /** Format: int64 */
            rollNumber: number;
            /** Format: uuid */
            studentId: string;
        };
        AttendanceChange: {
            /**
             * @description Status yang dilihat guru sebelum mengubah
             * @enum {string}
             */
            previous: "" | "H" | "S" | "I" | "A";
            /**
             * @description Kosong untuk menghapus status
             * @enum {string}
             */
            status: "" | "H" | "S" | "I" | "A";
            /** Format: uuid */
            studentId: string;
        };
        AttendanceDay: {
            class: components["schemas"]["OfficialClass"];
            /** Format: date */
            day: string;
            /** @description Pelajaran yang sedang berlangsung */
            live?: components["schemas"]["LiveLesson"];
            marks: components["schemas"]["AttendanceMark"][];
            roster: components["schemas"]["OfficialStudent"][];
            timezone: string;
            /** Format: date */
            today: string;
        };
        AttendanceInputBody: {
            /** @description Hanya siswa yang berubah */
            entries: components["schemas"]["AttendanceChange"][];
        };
        AttendanceMark: {
            /** Format: date-time */
            recordedAt: string;
            recordedBy: string;
            /** @enum {string} */
            source: "manual" | "card" | "qr";
            /** @enum {string} */
            status: "H" | "S" | "I" | "A";
            /** Format: uuid */
            studentId: string;
        };
        AttendanceRow: {
            /** Format: int64 */
            A: number;
            /** Format: int64 */
            H: number;
            /** Format: int64 */
            I: number;
            /** Format: int64 */
            S: number;
            /** Format: int64 */
            days: number;
            /** Format: double */
            presentRate: number | null;
            /** Format: uuid */
            studentId: string;
        };
        AttendanceSession: {
            /** Format: date-time */
            expiresAt: string;
            token: string;
        };
        AttendanceSummary: {
            attention: components["schemas"]["Attention"][];
            /**
             * Format: double
             * @description Rata-rata persen hadir per siswa
             */
            averageRate: number | null;
            /** Format: date */
            from: string;
            /** Format: int64 */
            recordedDays: number;
            roster: components["schemas"]["Student"][];
            /** @description Urutan sama dengan roster */
            students: components["schemas"]["AttendanceRow"][];
            /** Format: int64 */
            threshold: number;
            /** Format: date */
            to: string;
        };
        Attention: {
            /** Format: int64 */
            absences: number;
            /** @description YYYY-MM */
            month: string;
            name: string;
            /** Format: uuid */
            studentId: string;
        };
        CardSheet: {
            cards: components["schemas"]["AttendanceCard"][];
            className: string;
        };
        CardsInputBody: {
            /** @description Ganti kartu satu siswa. Kartu lamanya berhenti berlaku */
            replaceStudentId?: string;
        };
        ClaimAttendanceInputBody: {
            /** @description Kode pribadi pada kartu siswa */
            pass: string;
            session: string;
        };
        ClaimInputBody: {
            consentVersion: string;
            token: string;
        };
        Claimed: {
            /** @enum {string} */
            status: "present" | "already_present" | "manual_kept";
        };
        ClassCreateInputBody: {
            /** @description Keanggotaan guru kelas */
            homeroomId?: string;
            name: string;
        };
        ClassGroup: {
            class: string;
            /** Format: uuid */
            classId: string;
            /** @description Tanggal penilaian */
            day: string;
            /**
             * Format: int64
             * @description Hari presensi yang tercatat
             */
            days: number | null;
            /**
             * Format: int64
             * @description 0 bila nama kelas tidak menyebutkannya
             */
            grade: number;
            /** Format: int64 */
            students: number | null;
            teacher: string;
            /**
             * Format: uuid
             * @description Guru kelas, bila pembaca boleh melihatnya
             */
            teacherId: string | null;
            /** @description Nama penilaian */
            title: string;
            /**
             * Format: double
             * @description Rata-rata nilai, atau persen kehadiran
             */
            value: number | null;
        };
        ClassUpdateInputBody: {
            homeroomId?: string;
            name: string;
            /** Format: int64 */
            version: number;
        };
        Classroom: {
            /** Format: int64 */
            academicYear: number;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: int64 */
            studentCount: number;
            /** Format: int64 */
            version: number;
        };
        ClassroomCreateInputBody: {
            /** Format: int64 */
            academicYear: number;
            /** Format: int64 */
            grade: number;
            name: string;
        };
        ClassroomDetail: {
            /** Format: int64 */
            academicYear: number;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: int64 */
            studentCount: number;
            students: components["schemas"]["Student"][];
            /** Format: int64 */
            version: number;
        };
        ClassroomList: {
            items: components["schemas"]["Classroom"][];
        };
        ClassroomUpdateInputBody: {
            /** Format: int64 */
            grade: number;
            name: string;
            /** Format: int64 */
            version: number;
        };
        ColumnDraft: {
            /** Format: uuid */
            assessmentId: string;
            scores: components["schemas"]["ScoreEntry"][];
        };
        ColumnInfo: {
            /** Format: int64 */
            maxScore: number;
            title: string;
        };
        ColumnTarget: {
            /**
             * Format: uuid
             * @description Kolom yang sudah ada
             */
            assessmentId?: string;
            /** @enum {string} */
            kind: "FORMATIF" | "TUGAS_LKPD" | "SUMATIF_LM";
            /** @description Kolom baru, bila assessmentId kosong */
            new?: components["schemas"]["NewColumn"];
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** Format: uuid */
            subjectId: string;
        };
        ConfirmInputBody: {
            password: string;
        };
        ConnectInputBody: {
            currentPassword: string;
            returnTo: string;
            /** @enum {string} */
            surface: "guru" | "school" | "pwa";
        };
        ConnectOutputBody: {
            /** @description Halaman persetujuan Google */
            location: string;
        };
        ConsentInputBody: {
            consentVersion: string;
        };
        CopiedMedia: {
            /** @enum {string} */
            kind: "reading" | "slides" | "visual" | "song";
            pages: number[];
            /** @description Urutan sama dengan bagian. Benar bila bagian itu punya gambar */
            pictures: boolean[];
            reading?: components["schemas"]["Reading"];
            slides?: components["schemas"]["Slides"];
            song?: components["schemas"]["Song"];
            title: string;
            visual?: components["schemas"]["Visual"];
        };
        Copy: {
            exam?: components["schemas"]["Exam"];
            /**
             * Format: int64
             * @description 0 bila tidak dicantumkan
             */
            grade: number;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            media: components["schemas"]["CopiedMedia"][];
            subject: string;
            /** @description Teks materi */
            text: string;
            title: string;
            worksheet?: components["schemas"]["Worksheet"];
        };
        CreateInputBody: {
            /**
             * Format: int64
             * @description Tahun awal tahun ajaran
             */
            academicYear: number;
            consentVersion: string;
            district?: string;
            name: string;
            npsn?: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** @enum {string} */
            timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
        };
        CreateInputBody1: {
            findings: string;
            /** @enum {string} */
            focus: "PLANNING" | "DELIVERY" | "ASSESSMENT";
            followUp: string;
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            submissionId?: string;
            /**
             * Format: uuid
             * @description Keanggotaan guru
             */
            teacherId: string;
        };
        CreateInputBody2: {
            /** Format: int64 */
            academicYear: number;
            /** Format: uuid */
            id: string;
            note: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            title: string;
        };
        Crossword: {
            entries: components["schemas"]["CrosswordEntry"][];
            /** @description Dihitung server dari jawaban */
            grid: components["schemas"]["CrosswordGrid"];
            /** @description Kata lain dari materi yang belum dipakai */
            spares: components["schemas"]["CrosswordEntry"][];
        };
        CrosswordEntry: {
            answer: string;
            clue: string;
            /** @description Kalimat materi yang membuktikan jawaban */
            evidence: string;
            id: string;
        };
        CrosswordGrid: {
            /** Format: int64 */
            height: number;
            leftovers: components["schemas"]["CrosswordLeftover"][];
            /** Format: int64 */
            width: number;
            /** @description Urut nomor, mendatar lebih dulu */
            words: components["schemas"]["CrosswordWord"][];
        };
        CrosswordLeftover: {
            id: string;
            /** @enum {string} */
            reason: "invalid" | "duplicate" | "noFit" | "limit";
        };
        CrosswordPreviewBody: {
            entries: components["schemas"]["CrosswordEntry"][];
        };
        CrosswordWord: {
            /** Format: int64 */
            col: number;
            down: boolean;
            id: string;
            letters: string;
            /** Format: int64 */
            number: number;
            /** Format: int64 */
            row: number;
        };
        Cue: {
            /** Format: double */
            end: number;
            /** Format: int64 */
            line: number;
            /** Format: double */
            start: number;
        };
        DecisionInputBody: {
            approve: boolean;
            /** @description Wajib saat menolak. Dibaca admin sekolah */
            reason?: string;
            /** Format: date-time */
            submittedAt: string;
        };
        DescriptionInputBody: {
            /** @description Kosong untuk kembali ke deskripsi otomatis */
            text: string;
            /** Format: int64 */
            version: number;
        };
        Distractor: {
            /** Format: int64 */
            count: number;
            letter: string;
            /** Format: int64 */
            percent: number;
            text: string;
        };
        DocumentCopyBody: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            variant?: "remedial";
        };
        DocumentCreateExamBody: {
            body: components["schemas"]["Exam"];
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            sources: components["schemas"]["SourceInput"][];
            subject: string;
            /** @description Kosong memakai nama bawaan */
            title: string;
        };
        DocumentCreateLessonPlanBody: {
            body: components["schemas"]["LessonPlan"];
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            sources: components["schemas"]["SourceInput"][];
            subject: string;
            /** @description Kosong memakai nama bawaan */
            title: string;
        };
        DocumentCreateWorksheetBody: {
            body: components["schemas"]["Worksheet"];
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            sources: components["schemas"]["SourceInput"][];
            subject: string;
            /** @description Kosong memakai nama bawaan */
            title: string;
        };
        DocumentExam: {
            body: components["schemas"]["Exam"];
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            /**
             * Format: int64
             * @description Jumlah soal atau butir
             */
            items: number;
            problem: components["schemas"]["MediaProblem"];
            sources: components["schemas"]["DocumentSource"][];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            subject: string;
            title: string;
            /** Format: int64 */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            /** @description Jenis ujian, jenis LKPD, atau semester modul ajar */
            variety: string;
            /** Format: int64 */
            version: number;
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        DocumentGenerationBody: {
            /** Format: int64 */
            version: number;
        };
        DocumentInfo: {
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            /**
             * Format: int64
             * @description Jumlah soal atau butir
             */
            items: number;
            problem: components["schemas"]["MediaProblem"];
            sources: components["schemas"]["DocumentSource"][];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            subject: string;
            title: string;
            /** Format: int64 */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            /** @description Jenis ujian, jenis LKPD, atau semester modul ajar */
            variety: string;
            /** Format: int64 */
            version: number;
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        DocumentLessonPlan: {
            body: components["schemas"]["LessonPlan"];
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            /**
             * Format: int64
             * @description Jumlah soal atau butir
             */
            items: number;
            problem: components["schemas"]["MediaProblem"];
            sources: components["schemas"]["DocumentSource"][];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            subject: string;
            title: string;
            /** Format: int64 */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            /** @description Jenis ujian, jenis LKPD, atau semester modul ajar */
            variety: string;
            /** Format: int64 */
            version: number;
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        DocumentList: {
            items: components["schemas"]["DocumentInfo"][];
            /** Format: int64 */
            limit: number;
        };
        DocumentSource: {
            materialId?: string;
            pages: number[];
            title: string;
        };
        DocumentUpdateExamBody: {
            body: components["schemas"]["Exam"];
            /** Format: int64 */
            grade: number;
            subject: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        DocumentUpdateLessonPlanBody: {
            body: components["schemas"]["LessonPlan"];
            /** Format: int64 */
            grade: number;
            subject: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        DocumentUpdateWorksheetBody: {
            body: components["schemas"]["Worksheet"];
            /** Format: int64 */
            grade: number;
            subject: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        DocumentWorksheet: {
            body: components["schemas"]["Worksheet"];
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            /**
             * Format: int64
             * @description Jumlah soal atau butir
             */
            items: number;
            problem: components["schemas"]["MediaProblem"];
            sources: components["schemas"]["DocumentSource"][];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            subject: string;
            title: string;
            /** Format: int64 */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            /** @description Jenis ujian, jenis LKPD, atau semester modul ajar */
            variety: string;
            /** Format: int64 */
            version: number;
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        DraftInputBody: {
            daysOff: string[];
            lessons: components["schemas"]["LessonInput"][];
            /**
             * @description Mengubah zona waktu sekolah. Kosong bila tetap
             * @enum {string}
             */
            timezone?: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
            /** Format: int64 */
            version: number;
        };
        DraftInputBody1: {
            /** @enum {string} */
            kind: "reading" | "slides" | "visual" | "song";
            /** Format: uuid */
            materialId: string;
            pages: number[];
        };
        Error: {
            error: components["schemas"]["ErrorDetail"];
        };
        ErrorDetail: {
            /** @description Kode stabil untuk klien */
            code: string;
            /**
             * Format: int64
             * @description Angka untuk pesan yang ditulis klien, misalnya sisa percobaan atau menit
             */
            count?: number;
            /** @description Pesan per isian */
            fields?: {
                [key: string]: string;
            };
            /** @description Pesan yang boleh ditampilkan */
            message: string;
            requestId?: string;
        };
        Exam: {
            counts: components["schemas"]["QuestionCounts"];
            /** @enum {string} */
            difficulty: "easy" | "medium" | "hard" | "mixed";
            header: components["schemas"]["ExamHeader"];
            /** Format: int64 */
            minutes: number;
            /** @description Kosong saat dokumen dibuat */
            questions: components["schemas"]["ExamQuestion"][];
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            summary: string;
            /** @enum {string} */
            type: "daily" | "midterm" | "final" | "remedial";
        };
        ExamHeader: {
            district: string;
            grade: string;
            minutes: string;
            school: string;
            semester: string;
            subject: string;
        };
        ExamQuestion: {
            answer: string;
            /** @enum {string} */
            difficulty: "easy" | "medium" | "hard";
            explanation: string;
            /** @enum {string} */
            form: "multipleChoice" | "shortAnswer" | "essay";
            id: string;
            indicator: string;
            /** @enum {string} */
            level: "C1" | "C2" | "C3" | "C4";
            options: string[];
            outcome: string;
            prompt: string;
            rubric: string;
            /** Format: double */
            score: number;
            topic: string;
        };
        Figures: {
            groups: components["schemas"]["ClassGroup"][];
            /**
             * Format: int64
             * @description Kelompok kecil yang tidak dirinci dan tidak dihitung
             */
            hidden: number;
            /**
             * Format: int64
             * @description Nilai atau siswa di balik angka sekolah
             */
            records: number;
            /**
             * Format: double
             * @description Seluruh sekolah, dari kelompok yang tampil saja
             */
            value: number | null;
        };
        Foldable: {
            panels: components["schemas"]["FoldablePanel"][];
            /** @description Pertanyaan pemantik untuk guru */
            questions: string[];
            rubric: string[];
            /** @description Langkah gunting, lipat, dan tempel */
            steps: string[];
        };
        FoldablePanel: {
            answer: string;
            frontPrompt: string;
            frontTitle: string;
            id: string;
            insideText: string;
            insideTitle: string;
        };
        ForgotInputBody: {
            /** Format: email */
            email: string;
        };
        GradeCell: {
            /**
             * Format: double
             * @description Skala 0 sampai 100, dua desimal, sebelum pembulatan
             */
            effective: number | null;
            excused: boolean;
            /** Format: double */
            remedial: number | null;
            /** Format: int64 */
            rounded: number | null;
            /** Format: double */
            score: number | null;
        };
        Gradebook: {
            assessments: components["schemas"]["Assessment"][];
            classroom: components["schemas"]["Classroom"];
            /** @description Urutan sama dengan students */
            grades: components["schemas"]["StudentGrade"][];
            perColumn: components["schemas"]["AssessmentStats"][];
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            settings: components["schemas"]["Settings"];
            stats: components["schemas"]["Stats"];
            students: components["schemas"]["Student"][];
            subject: components["schemas"]["Subject"];
            /**
             * Format: int64
             * @description Versi pengaturan. 0 selama memakai bawaan
             */
            version: number;
        };
        GradebookList: {
            items: components["schemas"]["Gradebook"][];
        };
        GuruPlan: {
            /** @description Paket pribadi atau sekolah sedang aktif */
            allowed: boolean;
            personal: components["schemas"]["Plan"];
            school?: components["schemas"]["SchoolCover"];
        };
        Health: {
            /** @enum {string} */
            status: "ok";
        };
        Invitation: {
            /** Format: date-time */
            createdAt: string;
            email: string;
            /** Format: date-time */
            expiresAt: string;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            /** @enum {string} */
            status: "open" | "claimed" | "revoked" | "expired";
        };
        InvitationList: {
            items: components["schemas"]["Invitation"][];
        };
        InviteInputBody: {
            /** @description Kata sandi pengirim. Wajib untuk peran ADMIN */
            currentPassword?: string;
            /** Format: email */
            email: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            sendEmail: boolean;
        };
        Invoice: {
            /**
             * Format: int64
             * @description Rupiah. Kosong selama harga belum ditetapkan
             */
            amount?: number;
            /** Format: date-time */
            createdAt: string;
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            paidAt?: string;
            /** Format: int64 */
            periodDays: number;
            simulated: boolean;
            /** @enum {string} */
            status: "pending" | "paid" | "cancelled";
        };
        Journal: {
            logs: components["schemas"]["TeachingLog"][];
            /** @description Jadwal yang sudah lewat tanpa jurnal */
            missing: components["schemas"]["MissingLesson"][];
            month: string;
            /** Format: date */
            today: string;
        };
        JournalBody: {
            /** Format: date */
            day: string;
            note: string;
            title: string;
        };
        JournalList: {
            items: components["schemas"]["OfficialJournal"][];
        };
        JournalUpdateInputBody: {
            /** Format: date */
            day: string;
            note: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        KindShare: {
            /** Format: double */
            average: number | null;
            /** Format: int64 */
            count: number;
            /** @enum {string} */
            kind: "FORMATIF" | "TUGAS_LKPD" | "SUMATIF_LM" | "PTS" | "PAS";
            /**
             * Format: double
             * @description Bobot setelah jenis yang kosong dibagi rata ke jenis lain
             */
            share: number;
            /** Format: int64 */
            weight: number;
        };
        Labeling: {
            caption: string;
            labels: components["schemas"]["PictureLabel"][];
            title: string;
        };
        Lesson: {
            /** Format: uuid */
            classId: string;
            className: string;
            /** Format: int64 */
            end: number;
            room: string;
            /**
             * Format: int64
             * @description Menit sejak pukul 00.00
             */
            start: number;
            subject: string;
            /** Format: uuid */
            teacherId: string;
            teacherName: string;
            /** @description Salah bila gurunya sudah tidak aktif */
            valid: boolean;
            /**
             * Format: int64
             * @description 0 untuk Minggu
             */
            weekday: number;
        };
        LessonInput: {
            /** Format: uuid */
            classId: string;
            /** Format: int64 */
            end: number;
            room?: string;
            /** Format: int64 */
            start: number;
            subject: string;
            /** Format: uuid */
            teacherId: string;
            /** Format: int64 */
            weekday: number;
        };
        LessonPlan: {
            attachments: components["schemas"]["Attachment"][];
            content?: components["schemas"]["PlanContent"];
            /** Format: int64 */
            meetings: number;
            /**
             * Format: int64
             * @description Menit per jam pelajaran
             */
            minutes: number;
            /**
             * Format: int64
             * @description Jam pelajaran
             */
            periods: number;
            /** @description Diisi server */
            school: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** @description Diisi server */
            teacher: string;
            /**
             * Format: int64
             * @description Awal tahun ajaran, diisi server
             */
            year: number;
        };
        LessonRecord: {
            class: string;
            /** Format: date */
            day: string;
            /** Format: int64 */
            end: number | null;
            /** Format: int64 */
            grade: number;
            /** Format: uuid */
            id: string;
            note: string;
            reflection: string;
            /**
             * Format: int64
             * @description Menit sejak tengah malam
             */
            start: number | null;
            /** @enum {string} */
            status: "TAUGHT" | "NOT_TAUGHT" | "REPLACED";
            subject: string;
            teacher: string;
            topic: string;
        };
        LessonRecords: {
            items: components["schemas"]["LessonRecord"][];
        };
        Library: {
            items: components["schemas"]["LibraryItem"][];
        };
        LibraryCopy: {
            /**
             * Format: uuid
             * @description Perangkat baru di akun sendiri
             */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
        };
        LibraryDetail: {
            content: components["schemas"]["Copy"];
            /**
             * Format: int64
             * @description Berapa kali disalin
             */
            copies: number;
            description: string;
            files: string[];
            /**
             * Format: int64
             * @description 0 bila tidak dicantumkan
             */
            grade: number;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            mine: boolean;
            /** Format: date-time */
            publishedAt: string;
            publisher: string;
            revocable: boolean;
            subject: string;
            title: string;
        };
        LibraryItem: {
            /**
             * Format: int64
             * @description Berapa kali disalin
             */
            copies: number;
            description: string;
            /**
             * Format: int64
             * @description 0 bila tidak dicantumkan
             */
            grade: number;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            mine: boolean;
            /** Format: date-time */
            publishedAt: string;
            publisher: string;
            revocable: boolean;
            subject: string;
            title: string;
        };
        LimitsInputBody: {
            /** Format: int64 */
            aiMember: number | null;
            /** Format: int64 */
            aiSchool: number | null;
            /** Format: int64 */
            seats: number | null;
            /** Format: int64 */
            version: number;
        };
        LiveLesson: {
            /** Format: int64 */
            end: number;
            /** Format: date-time */
            endsAt: string;
            /** Format: int64 */
            start: number;
            subject: string;
        };
        LogBody: {
            /** Format: uuid */
            examId: string | null;
            implementation: string;
            /** Format: uuid */
            materialId: string | null;
            reason: string;
            reflection: string;
            /** @description Refleksi hanya dibagikan bila guru memilihnya */
            shareReflection: boolean;
            /** @enum {string} */
            status: "TAUGHT" | "NOT_TAUGHT" | "REPLACED";
            topic: string;
            /**
             * Format: int64
             * @description 0 bila jurnal belum ada
             */
            version: number;
            /** Format: uuid */
            worksheetId: string | null;
        };
        LoginInputBody: {
            /** Format: email */
            email: string;
            password: string;
            returnTo?: string;
        };
        Mark: {
            note: string;
            /** @enum {string} */
            status: "H" | "S" | "I" | "A";
            /** Format: uuid */
            studentId: string;
        };
        MarkInput: {
            comment: string;
            /** Format: double */
            score: number | null;
        };
        MarksInputBody: {
            /** @description Semua soal, menurut id */
            marks: {
                [key: string]: components["schemas"]["MarkInput"];
            };
            /** Format: int64 */
            version: number;
        };
        Matching: {
            pairs: components["schemas"]["MatchingPair"][];
        };
        MatchingPair: {
            id: string;
            left: string;
            right: string;
        };
        Material: {
            archived: boolean;
            /** Format: date-time */
            createdAt: string;
            file: components["schemas"]["MaterialFile"];
            /** Format: uuid */
            id: string;
            /** @description Jenis media yang sudah jadi */
            media: string[];
            /**
             * Format: int64
             * @description Jumlah halaman PDF, 0 untuk teks
             */
            pages: number;
            pinned: boolean;
            /**
             * @description Alasan teks belum bisa dipakai sekaligus
             * @enum {string}
             */
            problem: "" | "UNREADABLE" | "TOO_LONG" | "TOO_MANY_PAGES";
            /** Format: uuid */
            subjectId: string | null;
            title: string;
            /** Format: int64 */
            version: number;
        };
        MaterialDetail: {
            archived: boolean;
            /** Format: date-time */
            createdAt: string;
            file: components["schemas"]["MaterialFile"];
            /** Format: uuid */
            id: string;
            /** @description Jenis media yang sudah jadi */
            media: string[];
            /**
             * Format: int64
             * @description Jumlah halaman PDF, 0 untuk teks
             */
            pages: number;
            pinned: boolean;
            /**
             * @description Alasan teks belum bisa dipakai sekaligus
             * @enum {string}
             */
            problem: "" | "UNREADABLE" | "TOO_LONG" | "TOO_MANY_PAGES";
            /** @description Bab atau kelompok halaman yang bisa dipilih */
            sections: components["schemas"]["Section"][];
            /** Format: uuid */
            subjectId: string | null;
            text: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        MaterialFile: {
            name: string;
            /** Format: int64 */
            size: number;
            /** @enum {string} */
            type: "application/pdf" | "text/plain";
        };
        MaterialList: {
            items: components["schemas"]["Material"][];
        };
        MaterialUpdateInputBody: {
            archived: boolean;
            pinned: boolean;
            /** Format: uuid */
            subjectId: string | null;
            /** Format: int64 */
            version: number;
        };
        Me: {
            email: string;
            googleLinked: boolean;
            /**
             * Format: int64
             * @description 0 berarti belum dipilih
             */
            grade: number;
            hasPassword: boolean;
            /** Format: uuid */
            id: string;
            name: string;
            /** @description Catatan guru, bukan keanggotaan sekolah */
            school: string;
            /** @enum {string} */
            timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
        };
        Media: {
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "reading" | "slides" | "visual" | "song";
            /** @description Halaman PDF yang dipilih. Kosong berarti seluruh materi */
            pages: number[];
            problem: components["schemas"]["MediaProblem"];
            source: components["schemas"]["MediaSource"];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            title: string;
            /**
             * Format: int64
             * @description 0 selama jumlahnya belum diketahui
             */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        MediaCounts: {
            /** Format: int64 */
            drafts: number;
            /** Format: int64 */
            ready: number;
        };
        MediaDetail: {
            /** Format: int64 */
            done: number;
            /** Format: date-time */
            generatedAt: string | null;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "reading" | "slides" | "visual" | "song";
            /** @description Halaman PDF yang dipilih. Kosong berarti seluruh materi */
            pages: number[];
            /** @description Urutan sama dengan bagian. Benar bila bagian itu punya gambar */
            pictures: boolean[];
            problem: components["schemas"]["MediaProblem"];
            reading?: components["schemas"]["Reading"];
            /**
             * Format: int64
             * @description Gambar yang sedang dibuat ulang
             */
            redrawing: number | null;
            /**
             * Format: int64
             * @description Sisa kesempatan membuat ulang gambar
             */
            redraws: number;
            slides?: components["schemas"]["Slides"];
            song?: components["schemas"]["Song"];
            source: components["schemas"]["MediaSource"];
            /** @enum {string} */
            status: "draft" | "queued" | "running" | "ready" | "failed";
            title: string;
            /**
             * Format: int64
             * @description 0 selama jumlahnya belum diketahui
             */
            total: number;
            /** Format: date-time */
            updatedAt: string;
            visual?: components["schemas"]["Visual"];
            /** @description Menunggu layanan AI sebelum mencoba lagi */
            waiting: boolean;
        };
        MediaLibrary: {
            counts: components["schemas"]["MediaCounts"];
            items: components["schemas"]["Media"][];
            /** Format: int64 */
            page: number;
            /** Format: int64 */
            pages: number;
        };
        MediaProblem: {
            code: string;
            message: string;
        };
        MediaSource: {
            /** @description Nama file, atau kosong untuk teks */
            file: string;
            /** Format: uuid */
            id: string;
            pdf: boolean;
            subject: string;
            title: string;
        };
        MemberList: {
            items: components["schemas"]["MemberView"][];
        };
        MemberView: {
            email: string;
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            joinedAt: string;
            name: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            /** Format: int64 */
            version: number;
        };
        Message: {
            /** @enum {string} */
            status: "ok";
        };
        MissingLesson: {
            className: string;
            /** Format: date */
            day: string;
            /** Format: int64 */
            end: number;
            /** Format: uuid */
            slotId: string;
            /** Format: int64 */
            start: number;
            subject: string;
            /** Format: int64 */
            weekday: number;
        };
        NPSNProof: {
            district: string;
            npsn: string;
            /** @description Sekolah lain yang sudah terverifikasi dengan NPSN ini */
            rival: string;
            school: string;
            /** Format: uuid */
            schoolId: string;
            sentBy: string;
            /** Format: int64 */
            size: number;
            /**
             * Format: date-time
             * @description Kirim kembali saat memutuskan, supaya bukti yang baru diganti tidak ikut diputuskan
             */
            submittedAt: string;
            /** @enum {string} */
            type: "application/pdf" | "image/jpeg" | "image/png";
        };
        NewColumn: {
            /** Format: int64 */
            maxScore: number;
            objective: string;
            /** @description Kosong memakai judul tugas */
            title: string;
        };
        NewStudent: {
            name: string;
            /** Format: int64 */
            rollNumber: number;
        };
        NewSubmission: {
            /** Format: int64 */
            academicYear: number;
            /**
             * Format: uuid
             * @description Dibuat klien, sehingga kiriman ulang tidak mengajukan dua kali
             */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            /**
             * Format: uuid
             * @description Untuk materi: hanya media ini beserta teks sumbernya
             */
            mediaId?: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** Format: uuid */
            sourceId: string;
        };
        Note: {
            /** @enum {string} */
            category: "POSITIF" | "PERLU_BIMBINGAN" | "P5";
            /** Format: date */
            day: string;
            /** @enum {string|null} */
            dimension: "BERIMAN" | "MANDIRI" | "GOTONG_ROYONG" | "BERNALAR_KRITIS" | "KREATIF" | "BERKEBINEKAAN" | null;
            /** Format: uuid */
            id: string;
            /** @enum {string|null} */
            level: "MB" | "B" | "BSH" | "SB" | null;
            /** @description Boleh tampil di mini rapor dan pesan wali */
            shareable: boolean;
            /** Format: uuid */
            studentId: string;
            text: string;
            /** Format: int64 */
            version: number;
        };
        NoteCreateInputBody: {
            /** @enum {string} */
            category: "POSITIF" | "PERLU_BIMBINGAN" | "P5";
            /** Format: date */
            day: string;
            /** @enum {string|null} */
            dimension: "BERIMAN" | "MANDIRI" | "GOTONG_ROYONG" | "BERNALAR_KRITIS" | "KREATIF" | "BERKEBINEKAAN" | null;
            /**
             * Format: uuid
             * @description Dibuat klien, sehingga kiriman ulang tidak menambah catatan kedua
             */
            id: string;
            /** @enum {string|null} */
            level: "MB" | "B" | "BSH" | "SB" | null;
            shareable: boolean;
            /** Format: uuid */
            studentId: string;
            text: string;
        };
        NoteList: {
            items: components["schemas"]["Note"][];
            /** Format: int64 */
            total: number;
        };
        NoteUpdateInputBody: {
            /** @enum {string} */
            category: "POSITIF" | "PERLU_BIMBINGAN" | "P5";
            /** Format: date */
            day: string;
            /** @enum {string|null} */
            dimension: "BERIMAN" | "MANDIRI" | "GOTONG_ROYONG" | "BERNALAR_KRITIS" | "KREATIF" | "BERKEBINEKAAN" | null;
            /** @enum {string|null} */
            level: "MB" | "B" | "BSH" | "SB" | null;
            shareable: boolean;
            text: string;
            /** Format: int64 */
            version: number;
        };
        NpsnProofs: {
            items: components["schemas"]["NPSNProof"][];
        };
        Observation: {
            columns: string[];
            /** @description Contoh isian tabel untuk guru */
            examples: string[][];
            objective: string;
            questions: components["schemas"]["ObservationQuestion"][];
            /** Format: int64 */
            rows: number;
            steps: string[];
            supplies: string[];
        };
        ObservationQuestion: {
            answer: string;
            id: string;
            prompt: string;
        };
        OfficialAssessment: {
            /** Format: date */
            day: string;
            /** Format: uuid */
            id: string;
            recordedBy: string;
            scores: components["schemas"]["OfficialScore"][];
            title: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: int64 */
            version: number;
        };
        OfficialClass: {
            /** Format: int64 */
            academicYear: number;
            /**
             * @description Guru yang hanya punya jadwal mendapat akses presensi
             * @enum {string}
             */
            access: "full" | "attendance";
            /** Format: uuid */
            homeroomId?: string;
            homeroomName?: string;
            /** Format: uuid */
            id: string;
            name: string;
            /**
             * Format: int64
             * @description Siswa aktif
             */
            students: number;
            /** Format: int64 */
            version: number;
        };
        OfficialClassDetail: {
            /** Format: int64 */
            academicYear: number;
            /**
             * @description Guru yang hanya punya jadwal mendapat akses presensi
             * @enum {string}
             */
            access: "full" | "attendance";
            /** @description Tanggal yang sudah punya presensi, terbaru dulu. Kosong untuk akses presensi saja */
            attendanceDays: string[];
            /** Format: uuid */
            homeroomId?: string;
            homeroomName?: string;
            /** Format: uuid */
            id: string;
            name: string;
            roster: components["schemas"]["OfficialStudent"][];
            /**
             * Format: int64
             * @description Siswa aktif
             */
            students: number;
            /** Format: int64 */
            version: number;
        };
        OfficialClassList: {
            items: components["schemas"]["OfficialClass"][];
        };
        OfficialJournal: {
            /** Format: date */
            day: string;
            /** Format: uuid */
            id: string;
            note: string;
            recordedBy: string;
            title: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: int64 */
            version: number;
        };
        OfficialScore: {
            /** Format: uuid */
            studentId: string;
            /** Format: double */
            value: number;
        };
        OfficialStudent: {
            active: boolean;
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: int64 */
            rollNumber: number;
        };
        Overview: {
            /** Format: int64 */
            academicYear: number;
            grades: components["schemas"]["Figures"];
            /**
             * Format: int64
             * @description Staf aktif
             */
            members: number;
            presence: components["schemas"]["Figures"];
            readiness: components["schemas"]["Readiness"];
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            teachers: components["schemas"]["TeacherReadiness"][];
            /** @description Rincian per guru tidak dibuka untuk operator */
            teachersHidden: boolean;
        };
        P5Progress: {
            /** Format: date */
            day: string;
            /** @enum {string} */
            dimension: "BERIMAN" | "MANDIRI" | "GOTONG_ROYONG" | "BERNALAR_KRITIS" | "KREATIF" | "BERKEBINEKAAN";
            /** @enum {string} */
            level: "MB" | "B" | "BSH" | "SB";
        };
        PINCard: {
            name: string;
            pin: string;
            /** Format: int64 */
            rollNumber: number;
            /** Format: uuid */
            studentId: string;
        };
        PINCards: {
            /** @description PIN hanya dikirim satu kali */
            cards: components["schemas"]["PINCard"][];
            portal: components["schemas"]["Portal"];
        };
        PasswordInputBody: {
            currentPassword: string;
            newPassword: string;
        };
        PendingLink: {
            email: string;
            hasPassword: boolean;
        };
        PictureLabel: {
            answer: string;
            clue: string;
            id: string;
        };
        PinInputBody: {
            /** @description Siswa yang PIN-nya dibuat ulang. Kosong berarti hanya siswa yang belum punya PIN */
            studentIds: string[];
        };
        Plan: {
            /** Format: date-time */
            activeUntil?: string;
            /**
             * Format: date-time
             * @description Batas unduh arsip setelah masa aktif
             */
            graceUntil?: string;
            invoices: components["schemas"]["Invoice"][];
            /** @enum {string} */
            payments: "simulation" | "closed";
            /** @enum {string} */
            phase: "unpaid" | "active" | "grace" | "ended";
        };
        PlanContent: {
            closing: string[];
            /** @description Kode dimensi profil lulusan */
            dimensions: string[];
            enrichment: string[];
            formative: string;
            notes: string;
            /** @description Tujuan pembelajaran */
            objectives: string[];
            opening: string[];
            /** @description Capaian pembelajaran */
            outcome: string;
            /** @description Pertanyaan pemantik */
            questions: string[];
            reflection: string;
            regular: string[];
            rubric: string;
            summative: string;
            /** @description Kegiatan inti untuk siswa yang perlu bimbingan */
            support: string[];
            topic: string;
        };
        PlanCounts: {
            /** Format: int64 */
            active: number;
            /** Format: int64 */
            ended: number;
            /** Format: int64 */
            grace: number;
            /** Format: int64 */
            unpaid: number;
        };
        PlatformDefaults: {
            /** Format: int64 */
            member: number;
            /** Format: int64 */
            school: number;
            /** Format: int64 */
            seats: number;
            /** Format: int64 */
            teacher: number;
        };
        PlatformEvent: {
            /** @enum {string} */
            action: "settings.updated" | "limits.updated" | "npsn.approved" | "npsn.rejected" | "npsn.revoked";
            actor: string;
            after: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            at: string;
            before: {
                [key: string]: unknown;
            };
            /** Format: int64 */
            id: number;
            /** @description Kosong untuk pengaturan platform */
            school: string;
        };
        PlatformOverview: {
            defaults: components["schemas"]["PlatformDefaults"];
            events: components["schemas"]["PlatformEvent"][];
            guruUrl: string;
            /**
             * Format: int64
             * @description Rupiah dari pembayaran nyata yang terverifikasi bulan ini
             */
            income: number;
            /** Format: int64 */
            payments: number;
            schoolPlans: components["schemas"]["PlanCounts"];
            settings: components["schemas"]["PlatformSettings"];
            teacherPlans: components["schemas"]["PlanCounts"];
            /** @description Bulan ini menurut WIB */
            usage: components["schemas"]["ProviderUsage"][];
        };
        PlatformSchool: {
            /** Format: date-time */
            activeUntil: string | null;
            /** Format: uuid */
            id: string;
            limits: components["schemas"]["SchoolLimits"];
            /** Format: int64 */
            members: number;
            name: string;
            /** @description Kosong bila belum terverifikasi */
            npsn: string;
            /** @enum {string} */
            phase: "unpaid" | "active" | "grace" | "ended";
        };
        PlatformSchools: {
            items: components["schemas"]["PlatformSchool"][];
            /** @description Kirim sebagai after untuk halaman berikutnya. Kosong bila habis */
            next: string;
        };
        PlatformSettings: {
            /**
             * Format: int64
             * @description Pembuatan AI per Guru mandiri per hari. Null memakai bawaan, nol menutup
             */
            aiTeacherLimit: number | null;
            /**
             * Format: double
             * @description Tarif untuk perkiraan biaya saja
             */
            kieIdrPerCredit: number | null;
            /** Format: int64 */
            version: number;
        };
        Portal: {
            code: string;
            open: boolean;
            students: components["schemas"]["PortalStudent"][];
        };
        PortalInputBody: {
            /** @description Wajib benar saat pertama kali dibuka */
            notice: boolean;
            open: boolean;
        };
        PortalStudent: {
            active: boolean;
            /** Format: uuid */
            id: string;
            name: string;
            /**
             * @description LOCKED terbuka sendiri, BLOCKED hanya dibuka guru
             * @enum {string}
             */
            pin: "NONE" | "ACTIVE" | "LOCKED" | "BLOCKED";
            /** Format: int64 */
            rollNumber: number;
            /**
             * Format: int64
             * @description Jumlah perangkat yang sedang masuk
             */
            sessions: number;
        };
        Presence: {
            /** Format: int64 */
            A: number;
            /** Format: int64 */
            H: number;
            /** Format: int64 */
            I: number;
            /** Format: int64 */
            S: number;
        };
        Preview: {
            consentVersion: string;
            email: string;
            /** Format: date-time */
            expiresAt: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            schoolName: string;
        };
        PreviewInputBody: {
            token: string;
        };
        PreviewInputBody1: {
            drafts: components["schemas"]["ColumnDraft"][];
            /** @description Pengaturan yang sedang dicoba. Kosong berarti memakai yang tersimpan */
            settings?: components["schemas"]["Settings"];
        };
        ProviderBalance: {
            /** Format: double */
            credits: number | null;
            /** @enum {string} */
            status: "ready" | "unconfigured" | "unavailable";
        };
        ProviderUsage: {
            /**
             * Format: double
             * @description Null bila penyedia tidak melaporkannya
             */
            credits: number | null;
            /**
             * Format: int64
             * @description Jumlah panggilan yang melaporkan kredit
             */
            creditsReported: number;
            /**
             * Format: int64
             * @description Kredit dikali tarif perkiraan, bukan tagihan
             */
            estimatedIdr: number | null;
            provider: string;
            /** Format: int64 */
            requests: number;
            /**
             * Format: int64
             * @description Null bila penyedia tidak melaporkannya
             */
            tokens: number | null;
        };
        PublishInputBody: {
            /** Format: int64 */
            version: number;
        };
        PublishInputBody1: {
            description: string;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            /** @description Pembagi menyatakan berhak membagikannya */
            rights: boolean;
            /** Format: uuid */
            sourceId: string;
            title: string;
        };
        Question: {
            /** Format: int64 */
            answerIndex: number;
            explanation: string;
            options: string[];
            question: string;
            /** Format: int64 */
            sectionIndex: number;
        };
        QuestionAnalysis: {
            /** Format: int64 */
            answered: number;
            /** Format: double */
            averageScore: number | null;
            /**
             * Format: int64
             * @description Jumlah siswa dengan skor penuh
             */
            correct: number;
            /**
             * Format: int64
             * @description Null selama belum ada yang dinilai
             */
            correctPercent: number | null;
            /** @description Pilihan salah yang paling banyak dipilih */
            distractor: components["schemas"]["Distractor"];
            /** @enum {string} */
            form: "multipleChoice" | "shortAnswer" | "essay";
            /** Format: int64 */
            graded: number;
            /** @description Termasuk tiga soal tersulit di bawah 75% */
            hardest: boolean;
            /** Format: double */
            maxScore: number;
            /** Format: int64 */
            number: number;
            prompt: string;
        };
        QuestionCounts: {
            /** Format: int64 */
            essay: number;
            /** Format: int64 */
            multipleChoice: number;
            /** Format: int64 */
            shortAnswer: number;
        };
        QuestionOption: {
            text: string;
            /** Format: int64 */
            value: number;
        };
        Readiness: {
            /**
             * Format: int64
             * @description Naskah ujian dengan kisi-kisi lengkap
             */
            blueprints: number;
            /** Format: int64 */
            exams: number;
            /** Format: int64 */
            materials: number;
            /** Format: int64 */
            media: number;
            /** Format: int64 */
            worksheets: number;
        };
        Reading: {
            quiz: components["schemas"]["Question"][];
            sections: components["schemas"]["ReadingSection"][];
            title: string;
        };
        ReadingSection: {
            heading: string;
            paragraphs: string[];
        };
        RecapList: {
            items: components["schemas"]["StudentRecap"][];
        };
        RegisterInputBody: {
            /** Format: email */
            email: string;
            name: string;
            password: string;
            returnTo?: string;
        };
        RenewInputBody: {
            sendEmail: boolean;
        };
        RenumberInputBody: {
            /** @description Setiap siswa kelas satu kali */
            order: components["schemas"]["RollNumber"][];
            /** Format: int64 */
            version: number;
        };
        ReplyInputBody: {
            reply: string;
        };
        Report: {
            /** Format: int64 */
            academicYear: number;
            /** Format: date-time */
            createdAt: string;
            createdBy: string;
            /** Format: uuid */
            id: string;
            /**
             * Format: date-time
             * @description Null selama masih draf
             */
            lockedAt: string | null;
            lockedBy: string;
            /** @description Catatan metodologi sekolah */
            note: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            title: string;
            /** Format: int64 */
            version: number;
        };
        ReportDetail: {
            /** Format: int64 */
            academicYear: number;
            /** Format: date-time */
            createdAt: string;
            createdBy: string;
            /** @description Dihitung langsung selama draf, tetap setelah dikunci */
            figures: components["schemas"]["ReportFigures"];
            /** Format: uuid */
            id: string;
            /**
             * Format: date-time
             * @description Null selama masih draf
             */
            lockedAt: string | null;
            lockedBy: string;
            /** @description Catatan metodologi sekolah */
            note: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            title: string;
            /** Format: int64 */
            version: number;
        };
        ReportEdit: {
            note: string;
            title: string;
            /** Format: int64 */
            version: number;
        };
        ReportFigures: {
            methodology: string[];
            notes: components["schemas"]["ReportNote"][];
            overview: components["schemas"]["Overview"];
            school: components["schemas"]["ReportSchool"];
            submissions: components["schemas"]["ReportWork"][];
        };
        ReportList: {
            items: components["schemas"]["Report"][];
        };
        ReportNote: {
            /** Format: date-time */
            acknowledgedAt: string | null;
            /** @enum {string} */
            focus: "PLANNING" | "DELIVERY" | "ASSESSMENT";
            followUp: boolean;
            /** Format: date-time */
            sharedAt: string;
            teacher: string;
        };
        ReportSchool: {
            district: string;
            name: string;
            npsn: string;
        };
        ReportWork: {
            /** Format: date-time */
            at: string;
            /** Format: int64 */
            grade: number;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            subject: string;
            teacher: string;
            title: string;
        };
        ResetInputBody: {
            password: string;
            token: string;
        };
        ResolutionInputBody: {
            /** @enum {string} */
            use: "ASSIGNMENT" | "GRADEBOOK";
            /** Format: int64 */
            version: number;
        };
        ReviewItem: {
            /** @description Kunci jawaban */
            answer: string;
            comment: string;
            explanation: string;
            id: string;
            /** Format: int64 */
            number: number;
            prompt: string;
            /** Format: double */
            score: number | null;
        };
        RoleInputBody: {
            /** @description Kata sandi pengirim. Wajib untuk peran ADMIN */
            currentPassword?: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            /** Format: int64 */
            version: number;
        };
        RollNumber: {
            /** Format: int64 */
            rollNumber: number;
            /** Format: uuid */
            studentId: string;
        };
        Room: {
            /** @description Terbaru lebih dulu */
            assignments: components["schemas"]["Assignment"][];
            /** @description Null selama Ruang Kelas belum pernah dibuka */
            portal: components["schemas"]["Portal"];
        };
        Roster: {
            /** @description Nama kelas */
            classroom: string;
            code: string;
            students: components["schemas"]["RosterEntry"][];
        };
        RosterEntry: {
            /** Format: uuid */
            id: string;
            /** @description Nama pendek, misalnya Budi S. */
            name: string;
            /** Format: int64 */
            rollNumber: number;
        };
        ScanInputBody: {
            card: string;
        };
        ScanResult: {
            name: string;
            /** @enum {string} */
            status: "present" | "already_present" | "manual_kept";
        };
        School: {
            /**
             * Format: int64
             * @description Tahun awal tahun ajaran
             */
            academicYear: number;
            consentRequired: boolean;
            /** @description Versi kebijakan yang berlaku */
            consentVersion: string;
            district?: string;
            guruUrl: string;
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            membershipId: string;
            name: string;
            npsn?: string;
            /** @description Alasan bukti terakhir ditolak. Hanya untuk admin */
            npsnReason: string;
            /** @enum {string} */
            npsnStatus: "missing" | "unverified" | "pending" | "rejected" | "verified";
            operatorSeesTeachers: boolean;
            plan: components["schemas"]["SchoolPlanned"];
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            seats: components["schemas"]["Seats"];
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** @enum {string} */
            timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
            /** Format: int64 */
            version: number;
        };
        SchoolCover: {
            name: string;
            /** @enum {string} */
            phase: "unpaid" | "active" | "grace" | "ended";
        };
        SchoolLimits: {
            /** Format: int64 */
            aiMember: number | null;
            /** Format: int64 */
            aiSchool: number | null;
            /**
             * Format: int64
             * @description Null memakai bawaan, nol menutup
             */
            seats: number | null;
            /**
             * Format: int64
             * @description Pembuatan AI hari ini menurut WIB
             */
            usedToday: number;
            /** Format: int64 */
            version: number;
        };
        SchoolPlanned: {
            /** Format: date-time */
            activeUntil?: string;
            /** @enum {string} */
            phase: "unpaid" | "active" | "grace" | "ended";
        };
        SchoolSubmission: {
            /** Format: int64 */
            academicYear: number;
            /**
             * Format: int64
             * @description 0 bila tidak dicantumkan
             */
            grade: number;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            subject: string;
            /** Format: date-time */
            submittedAt: string;
            teacher: string;
            /**
             * Format: uuid
             * @description Keanggotaan guru
             */
            teacherId: string;
            title: string;
            /** Format: date-time */
            withdrawnAt: string | null;
        };
        SchoolSubmissionDetail: {
            /** Format: int64 */
            academicYear: number;
            content: components["schemas"]["Copy"];
            /** @description Nama gambar dan rekaman yang ikut disimpan */
            files: string[];
            /**
             * Format: int64
             * @description 0 bila tidak dicantumkan
             */
            grade: number;
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "MATERIAL" | "LKPD" | "EXAM";
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            subject: string;
            /** Format: date-time */
            submittedAt: string;
            teacher: string;
            /**
             * Format: uuid
             * @description Keanggotaan guru
             */
            teacherId: string;
            title: string;
            /** Format: date-time */
            withdrawnAt: string | null;
        };
        SchoolSubmissions: {
            items: components["schemas"]["SchoolSubmission"][];
        };
        ScoreEntry: {
            excused: boolean;
            /** Format: double */
            remedial: number | null;
            /** Format: double */
            score: number | null;
            /** Format: uuid */
            studentId: string;
        };
        ScoresInputBody: {
            /** @description Seluruh kolom. Siswa yang tidak dikirim menjadi kosong */
            scores: components["schemas"]["ScoreEntry"][];
            /** Format: int64 */
            version: number;
        };
        Seats: {
            /** Format: int64 */
            limit: number;
            /**
             * Format: int64
             * @description Undangan yang masih berlaku
             */
            reserved: number;
            /** Format: int64 */
            used: number;
        };
        Section: {
            /** Format: int64 */
            first: number;
            /** Format: int64 */
            last: number;
            /** @description Kosong bila berupa kelompok halaman tanpa judul */
            title: string;
            tooLong: boolean;
        };
        SentInvitation: {
            emailed: boolean;
            invitation: components["schemas"]["Invitation"];
            /** @description Hanya tampil sekali */
            link: string;
        };
        Session: {
            classroom: components["schemas"]["Classroom"];
            /** Format: date */
            day: string;
            log: components["schemas"]["TeachingLog"];
            sheet: components["schemas"]["Sheet"];
            slot: components["schemas"]["Slot"];
        };
        SessionInputBody: {
            attendance?: components["schemas"]["SheetBody"];
            log: components["schemas"]["LogBody"];
        };
        Settings: {
            /**
             * Format: int64
             * @description Kosong bila pengayaan tidak dipakai
             */
            enrichmentMin: number | null;
            /** Format: int64 */
            kktp: number;
            /** @description Nilai remedial paling tinggi sebesar KKTP */
            remedialCapped: boolean;
            weights: components["schemas"]["Weights"];
        };
        SettingsInputBody: {
            /**
             * Format: int64
             * @description Kosong bila pengayaan tidak dipakai
             */
            enrichmentMin: number | null;
            /** Format: int64 */
            kktp: number;
            /** @description Nilai remedial paling tinggi sebesar KKTP */
            remedialCapped: boolean;
            /** Format: int64 */
            version: number;
            weights: components["schemas"]["Weights"];
        };
        SettingsInputBody1: {
            /** Format: int64 */
            aiTeacherLimit: number | null;
            /** Format: double */
            kieIdrPerCredit: number | null;
            /** Format: int64 */
            version: number;
        };
        Sheet: {
            /** Format: date */
            day: string;
            /** @description Urutan sama dengan students. Bawaannya Hadir */
            marks: components["schemas"]["Mark"][];
            /** @description Siswa aktif pada tanggal ini, dan yang sudah tercatat */
            students: components["schemas"]["Student"][];
            /**
             * Format: int64
             * @description 0 selama absensi tanggal ini belum disimpan
             */
            version: number;
        };
        SheetBody: {
            marks: components["schemas"]["Mark"][];
            /**
             * Format: int64
             * @description Versi yang dilihat guru. 0 bila belum ada
             */
            version: number;
        };
        SignInInputBody: {
            pin: string;
            /** Format: uuid */
            studentId: string;
        };
        SignedIn: {
            /** @description Path tujuan setelah masuk */
            returnTo: string;
        };
        Slide: {
            points: string[];
            title: string;
        };
        Slides: {
            slides: components["schemas"]["Slide"][];
            title: string;
        };
        Slot: {
            /** Format: int64 */
            academicYear: number;
            className: string;
            /**
             * Format: uuid
             * @description Kelas pribadi yang ditautkan untuk absensi
             */
            classroomId: string | null;
            /** Format: int64 */
            end: number;
            /** Format: uuid */
            id: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /**
             * Format: int64
             * @description Menit sejak tengah malam
             */
            start: number;
            subject: string;
            /** Format: uuid */
            subjectId: string;
            /** Format: int64 */
            version: number;
            /** Format: int64 */
            weekday: number;
        };
        SlotCreateInputBody: {
            /** Format: int64 */
            academicYear: number;
            className: string;
            /** Format: uuid */
            classroomId: string | null;
            /** Format: int64 */
            end: number;
            /** @description Membuat mapel sekaligus, sebagai ganti subjectId */
            newSubject?: string;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** Format: int64 */
            start: number;
            /** Format: uuid */
            subjectId?: string;
            /** Format: int64 */
            weekday: number;
        };
        SlotList: {
            items: components["schemas"]["Slot"][];
        };
        SlotUpdateInputBody: {
            className: string;
            /** Format: uuid */
            classroomId: string | null;
            /** Format: int64 */
            end: number;
            /** Format: int64 */
            start: number;
            /** Format: uuid */
            subjectId?: string;
            /** Format: int64 */
            version: number;
            /** Format: int64 */
            weekday: number;
        };
        Song: {
            learningPoints: string[];
            sections: components["schemas"]["SongSection"][];
            title: string;
            versions: components["schemas"]["SongVersion"][];
        };
        SongSection: {
            lines: string[];
            /** @enum {string} */
            type: "verse" | "chorus" | "response";
        };
        SongVersion: {
            /** @description Kosong bila waktu lirik tidak diketahui */
            cues: components["schemas"]["Cue"][];
            /** Format: int64 */
            number: number;
        };
        SourceInput: {
            /** Format: uuid */
            materialId?: string;
            pages?: number[];
            text?: string;
            title?: string;
        };
        Stats: {
            /** Format: int64 */
            count: number;
            /** Format: double */
            deviation: number | null;
            /** Format: int64 */
            enrichment: number;
            /** Format: double */
            max: number | null;
            /** Format: double */
            mean: number | null;
            /** Format: double */
            min: number | null;
            /** Format: double */
            passRate: number | null;
            /**
             * Format: int64
             * @description Termasuk pengayaan
             */
            passed: number;
            /** Format: int64 */
            remedial: number;
        };
        StatusInputBody: {
            /** @enum {string} */
            status: "PUBLISHED" | "CLOSED" | "ARCHIVED";
        };
        Student: {
            /** Format: uuid */
            id: string;
            /**
             * Format: date
             * @description Mulai tanggal ini siswa tidak aktif
             */
            leftOn: string | null;
            name: string;
            nisn: string | null;
            /** Format: int64 */
            rollNumber: number;
        };
        StudentBody: {
            name: string;
            nisn: string | null;
            /** Format: int64 */
            rollNumber: number;
        };
        StudentClue: {
            clue: string;
            down: boolean;
            /** Format: int64 */
            length: number;
            /** Format: int64 */
            number: number;
        };
        StudentGrade: {
            /** @description Kunci berupa ID penilaian */
            cells: {
                [key: string]: components["schemas"]["GradeCell"];
            };
            description: string;
            /**
             * Format: int64
             * @description 0 selama deskripsi masih otomatis
             */
            descriptionVersion: number;
            /** Format: double */
            exact: number | null;
            kinds: components["schemas"]["KindShare"][];
            /** @description Jenis berbobot yang belum punya nilai. Nilai akhir masih sementara bila terisi */
            missingKinds: string[];
            /** @enum {string} */
            reason: "" | "NO_SCORES" | "ONLY_ZERO_WEIGHT";
            /** Format: int64 */
            rounded: number | null;
            /** @enum {string} */
            status: "BELUM_ADA_NILAI" | "PERLU_REMEDIAL" | "TUNTAS" | "PENGAYAAN";
            /** @description Tujuan pembelajaran dengan capaian terbaik */
            strongest: string;
            /** Format: uuid */
            studentId: string;
            /** @description Tujuan pembelajaran yang perlu bimbingan */
            weakest: string;
        };
        StudentMedia: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "reading" | "slides" | "visual" | "song";
            /** @description Urutan sama dengan bagian. Benar bila bagian itu punya gambar */
            pictures: boolean[];
            reading?: components["schemas"]["Reading"];
            slides?: components["schemas"]["Slides"];
            song?: components["schemas"]["Song"];
            title: string;
            visual?: components["schemas"]["Visual"];
        };
        StudentObservation: {
            columns: string[];
            objective: string;
            questions: string[];
            /** Format: int64 */
            rows: number;
            steps: string[];
            supplies: string[];
        };
        StudentPanel: {
            frontPrompt: string;
            frontTitle: string;
            insideTitle: string;
        };
        StudentQuestion: {
            /** @enum {string} */
            form: "multipleChoice" | "shortAnswer" | "essay";
            id: string;
            /** Format: double */
            maxScore: number;
            /** Format: int64 */
            number: number;
            options: components["schemas"]["QuestionOption"][];
            prompt: string;
        };
        StudentRecap: {
            /** @description Predikat terbaru tiap dimensi */
            p5: components["schemas"]["P5Progress"][];
            /** @description Tiga catatan terbaru selain P5 */
            recent: components["schemas"]["Note"][];
            /** Format: uuid */
            studentId: string;
        };
        StudentSession: {
            /** @description Nama kelas */
            classroom: string;
            code: string;
            student: components["schemas"]["RosterEntry"];
        };
        StudentTask: {
            /**
             * Format: int64
             * @description Yang sudah dikirim
             */
            attempts: number;
            /** @description Guru menutup tugas, atau tenggat lewat dan yang terlambat tidak diterima */
            closed: boolean;
            /** Format: date-time */
            dueAt: string | null;
            /** Format: uuid */
            id: string;
            instructions: string;
            /** Format: int64 */
            maxAttempts: number;
            /** @enum {string} */
            mode: "BACA" | "LATIHAN" | "NILAI";
            /** @enum {string} */
            place: "KELAS" | "RUMAH";
            /** @enum {string} */
            source: "EXAM" | "LKPD" | "MATERIAL";
            /**
             * @description Pengiriman terakhir, kosong bila belum ada
             * @enum {string}
             */
            status: "" | "COMPLETED" | "AUTO_GRADED" | "NEEDS_REVIEW" | "REVIEWED" | "APPROVED" | "REGRADE_PENDING";
            title: string;
        };
        StudentTaskDetail: {
            /**
             * Format: int64
             * @description Yang sudah dikirim
             */
            attempts: number;
            /** @description Guru menutup tugas, atau tenggat lewat dan yang terlambat tidak diterima */
            closed: boolean;
            /** Format: date-time */
            dueAt: string | null;
            /** Format: uuid */
            id: string;
            instructions: string;
            /** Format: int64 */
            maxAttempts: number;
            /** @description Media yang sudah dihapus guru tidak ikut */
            media: components["schemas"]["StudentMedia"][];
            /** @enum {string} */
            mode: "BACA" | "LATIHAN" | "NILAI";
            /** @enum {string} */
            place: "KELAS" | "RUMAH";
            /** @description Kosong bila tidak bisa dikerjakan lagi */
            questions: components["schemas"]["StudentQuestion"][];
            /** @description Urut percobaan */
            results: components["schemas"]["AttemptResult"][];
            /** @enum {string} */
            source: "EXAM" | "LKPD" | "MATERIAL";
            /**
             * @description Pengiriman terakhir, kosong bila belum ada
             * @enum {string}
             */
            status: "" | "COMPLETED" | "AUTO_GRADED" | "NEEDS_REVIEW" | "REVIEWED" | "APPROVED" | "REGRADE_PENDING";
            title: string;
            worksheet: components["schemas"]["StudentWorksheet"];
        };
        StudentTasks: {
            items: components["schemas"]["StudentTask"][];
        };
        StudentUpdateInputBody: {
            active: boolean;
            name: string;
            /** Format: int64 */
            rollNumber: number;
        };
        StudentUpdateInputBody1: {
            /** Format: date */
            leftOn: string | null;
            name: string;
            nisn: string | null;
            /** Format: int64 */
            rollNumber: number;
            /** Format: int64 */
            version: number;
        };
        StudentWorksheet: {
            caption: string;
            /** @description Teka-teki silang */
            clues: components["schemas"]["StudentClue"][];
            instruction: string;
            /** @description Petunjuk label, urut nomor */
            labels: string[];
            /** @description Menjodohkan */
            left: string[];
            observation: components["schemas"]["StudentObservation"];
            /** @description Lipat-lipatan */
            panels: components["schemas"]["StudentPanel"][];
            /** @description Sudah diacak */
            right: string[];
            /** @description Langkah melipat */
            steps: string[];
            /** @description Judul gambar yang dilabeli */
            title: string;
            /** @enum {string} */
            type: "crossword" | "foldable" | "matching" | "labeling" | "observation";
            /** @description Urut abjad, kosong bila guru tidak menampilkannya */
            wordBank: string[];
        };
        StudentsCreateInputBody: {
            students: components["schemas"]["NewStudent"][];
        };
        StudentsInputBody: {
            students: components["schemas"]["StudentBody"][];
            /** Format: int64 */
            version: number;
        };
        Subject: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        SubjectBody: {
            name: string;
        };
        SubjectList: {
            items: components["schemas"]["Subject"][];
        };
        Submission: {
            answers: {
                [key: string]: components["schemas"]["Answer"];
            };
            /** Format: int64 */
            attempt: number;
            /**
             * Format: double
             * @description Nilai di buku saat berbeda, null bila siswa dikecualikan
             */
            conflictScore: number | null;
            /**
             * Format: double
             * @description Nilai yang disetujui, dalam skala kolom
             */
            finalScore: number | null;
            /** Format: uuid */
            id: string;
            late: boolean;
            marks: {
                [key: string]: components["schemas"]["AnswerMark"];
            };
            /** Format: double */
            maxScore: number | null;
            /** Format: double */
            score: number | null;
            /** @enum {string} */
            status: "COMPLETED" | "AUTO_GRADED" | "NEEDS_REVIEW" | "REVIEWED" | "APPROVED" | "REGRADE_PENDING";
            /** Format: uuid */
            studentId: string;
            /** Format: date-time */
            submittedAt: string;
            /** @enum {string} */
            sync: "NONE" | "SYNCED" | "CONFLICT" | "KEPT" | "LINK_MISSING";
            /** Format: int64 */
            version: number;
        };
        SupervisionNote: {
            /** Format: date-time */
            acknowledgedAt: string | null;
            author: string;
            /** Format: date-time */
            createdAt: string;
            findings: string;
            /** @enum {string} */
            focus: "PLANNING" | "DELIVERY" | "ASSESSMENT";
            followUp: string;
            /** Format: uuid */
            id: string;
            reply: string;
            /** Format: date-time */
            sharedAt: string | null;
            /** @enum {string} */
            status: "DRAFT" | "SHARED" | "ACKNOWLEDGED";
            /** @description Judul perangkat yang dibahas, kosong bila tidak ada */
            submission: string;
            /** Format: uuid */
            submissionId: string | null;
            teacher: string;
            /** Format: uuid */
            teacherId: string;
        };
        SupervisionNotes: {
            items: components["schemas"]["SupervisionNote"][];
        };
        TeacherReadiness: {
            /**
             * Format: int64
             * @description Naskah ujian dengan kisi-kisi lengkap
             */
            blueprints: number;
            /** Format: int64 */
            exams: number;
            /**
             * Format: uuid
             * @description Keanggotaan
             */
            id: string;
            /** Format: int64 */
            materials: number;
            /** Format: int64 */
            media: number;
            name: string;
            /** @enum {string} */
            role: "ADMIN" | "OPERATOR" | "TEACHER";
            /** Format: int64 */
            worksheets: number;
        };
        TeachingLog: {
            className: string;
            /** Format: uuid */
            classroomId: string | null;
            /** Format: date */
            day: string;
            /** Format: int64 */
            end: number;
            /** Format: uuid */
            examId: string | null;
            /** Format: uuid */
            id: string;
            implementation: string;
            /** Format: uuid */
            materialId: string | null;
            presence: components["schemas"]["Presence"];
            reason: string;
            reflection: string;
            shareReflection: boolean;
            /** Format: uuid */
            slotId: string;
            /** Format: int64 */
            start: number;
            /** @enum {string} */
            status: "TAUGHT" | "NOT_TAUGHT" | "REPLACED";
            subject: string;
            topic: string;
            /** Format: int64 */
            version: number;
            /** Format: int64 */
            weekday: number;
            /** Format: uuid */
            worksheetId: string | null;
        };
        Timetable: {
            /** Format: int64 */
            academicYear: number;
            daysOff: string[];
            lessons: components["schemas"]["Lesson"][];
            /** Format: date-time */
            publishedAt?: string;
            /**
             * Format: int64
             * @description Nol bila belum pernah terbit
             */
            publishedVersion: number;
            /** Format: int64 */
            semester: number;
            timezone: string;
            /** Format: date */
            today: string;
        };
        TimetableConflict: {
            /** @enum {string} */
            kind: "class" | "teacher" | "room";
            message: string;
            name: string;
            /** Format: int64 */
            start: number;
            /** Format: int64 */
            weekday: number;
        };
        TimetableDraft: {
            /** Format: int64 */
            academicYear: number;
            /** @description Draf berbeda dari jadwal terbit */
            changed: boolean;
            conflicts: components["schemas"]["TimetableConflict"][];
            daysOff: string[];
            lessons: components["schemas"]["Lesson"][];
            /** Format: date-time */
            publishedAt?: string;
            /**
             * Format: int64
             * @description Nol bila belum pernah terbit
             */
            publishedVersion: number;
            /** Format: int64 */
            semester: number;
            timezone: string;
            /** Format: date */
            today: string;
            /**
             * Format: int64
             * @description Nol sebelum draf pertama disimpan
             */
            version: number;
        };
        UpdateInputBody: {
            /** Format: int64 */
            grade: number;
            name: string;
            school: string;
            /** @enum {string} */
            timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
        };
        UpdateInputBody1: {
            /**
             * Format: int64
             * @description Tahun awal tahun ajaran
             */
            academicYear: number;
            district?: string;
            name: string;
            npsn?: string;
            operatorSeesTeachers: boolean;
            /**
             * Format: int64
             * @enum {integer}
             */
            semester: 1 | 2;
            /** @enum {string} */
            timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
            /** Format: int64 */
            version: number;
        };
        VerifyInputBody: {
            /** @description Wajib bila tautan dibuka di browser lain: kata sandi yang dibuat saat mendaftar */
            password?: string;
            token: string;
        };
        Visual: {
            detail?: string;
            /** @enum {string} */
            kind: "earth" | "geometry" | "cube_net" | "photosynthesis" | "solar_system" | "blood_clot" | "assembly" | "food_chain" | "indonesia" | "respiratory" | "deliberation" | "angklung" | "circuit";
            /** @description Rantai makanan berurutan dari yang dimakan ke pemakannya */
            parts: components["schemas"]["VisualPart"][];
            steps: components["schemas"]["VisualStep"][];
            title: string;
        };
        VisualPart: {
            /** @description Titik tengah alas: x, kedalaman, tinggi */
            at?: number[];
            detail: string;
            id: string;
            label?: string;
            /** @enum {string} */
            shape?: "slab" | "cylinder" | "ring" | "wedge";
            /** @description Lebar, kedalaman, tinggi */
            size?: number[];
            /** @description Pergeseran saat bagian dipisahkan */
            spread?: number[];
            /** @enum {string} */
            tone?: "clay" | "sage" | "ochre" | "blue" | "ink";
        };
        VisualStep: {
            detail: string;
            /**
             * @description Yang disorot, atau pusat orbit pada Tata Surya
             * @enum {string}
             */
            focus: "light" | "water" | "carbon" | "leaf" | "oxygen" | "sugar" | "earth" | "sun";
            label: string;
            /** @description Langkah ini membahas stomata */
            stoma?: boolean;
        };
        Weights: {
            /** Format: int64 */
            FORMATIF: number;
            /** Format: int64 */
            PAS: number;
            /** Format: int64 */
            PTS: number;
            /** Format: int64 */
            SUMATIF_LM: number;
            /** Format: int64 */
            TUGAS_LKPD: number;
        };
        Worksheet: {
            /** Format: int64 */
            count: number;
            crossword?: components["schemas"]["Crossword"];
            /** @enum {string} */
            difficulty: "easy" | "medium" | "hard" | "mixed";
            foldable?: components["schemas"]["Foldable"];
            illustrated: boolean;
            instruction: string;
            labeling?: components["schemas"]["Labeling"];
            matching?: components["schemas"]["Matching"];
            /** @description Catatan untuk guru */
            notes: string;
            observation?: components["schemas"]["Observation"];
            /**
             * @description Diatur server
             * @enum {string}
             */
            picture: "" | "ready" | "failed";
            /**
             * @description Hanya untuk lipat-lipatan
             * @enum {string}
             */
            template: "" | "flap3" | "flap4" | "accordion" | "flipBook";
            /** @enum {string} */
            type: "crossword" | "foldable" | "matching" | "labeling" | "observation";
            wordBank: boolean;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    claimAttendance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClaimAttendanceInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Claimed"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    googleCallback: {
        parameters: {
            query?: {
                state?: string;
                code?: string;
                error?: string;
            };
            header?: never;
            path?: never;
            cookie?: {
                "__Host-oauth"?: string;
                oauth?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    Location?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getGoogleLink: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-google-link"?: string;
                "google-link"?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PendingLink"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    confirmGoogleLink: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-google-link"?: string;
                "google-link"?: string;
            };
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedIn"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    googlePwaCallback: {
        parameters: {
            query?: {
                state?: string;
                code?: string;
                error?: string;
            };
            header?: never;
            path?: never;
            cookie?: {
                "__Host-oauth"?: string;
                oauth?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    Location?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    googleSchoolCallback: {
        parameters: {
            query?: {
                state?: string;
                code?: string;
                error?: string;
            };
            header?: never;
            path?: never;
            cookie?: {
                "__Host-oauth"?: string;
                oauth?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    Location?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    startGoogle: {
        parameters: {
            query?: {
                surface?: "guru" | "school" | "pwa";
                returnTo?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    Location?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedIn"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-session"?: string;
                session?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Clear-Site-Data"?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    forgotPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ForgotInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    resetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedIn"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    verifyEmail: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-registration"?: string;
                registration?: string;
            };
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VerifyInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedIn"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    resendVerification: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-registration"?: string;
                registration?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listClassrooms: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createClassroom: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassroomCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getClassroom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateClassroom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassroomUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteClassroom: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    shareAssignment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssignmentInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssignmentDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getAssignment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssignmentDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteAssignment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    approveSubmissions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApprovalInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Approval"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    setAssignmentStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StatusInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssignmentDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    gradeSubmission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
                submissionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MarksInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssignmentDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    resolveScoreConflict: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assignmentId: string;
                submissionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolutionInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssignmentDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getAttendanceSummary: {
        parameters: {
            query?: {
                month?: string;
                semester?: 0 | 1 | 2;
                threshold?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AttendanceSummary"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getAttendanceSheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    saveAttendanceSheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SheetBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Sheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listGradebooks: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GradebookList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    exportClassroom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getGradebook: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createGradeColumn: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssessmentCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateGradeColumn: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
                assessmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssessmentUpdateInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteGradeColumn: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
                assessmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    saveScores: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
                assessmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScoresInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateScoreDescription: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
                studentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DescriptionInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    exportGradebook: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    previewGrades: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreviewInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateGradeSettings: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                subjectId: string;
                semester: 1 | 2;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SettingsInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Gradebook"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listStudentNotes: {
        parameters: {
            query?: {
                studentId?: string;
                semester?: 0 | 1 | 2;
                /** @description Hanya catatan yang boleh dibagikan */
                shareable?: boolean;
                category?: "" | "POSITIF" | "PERLU_BIMBINGAN" | "P5";
                dimension?: "" | "BERIMAN" | "MANDIRI" | "GOTONG_ROYONG" | "BERNALAR_KRITIS" | "KREATIF" | "BERKEBINEKAAN";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NoteList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createStudentNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoteCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Note"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getNoteRecap: {
        parameters: {
            query?: {
                studentId?: string;
                semester?: 0 | 1 | 2;
                /** @description Hanya catatan yang boleh dibagikan */
                shareable?: boolean;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecapList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateStudentNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                noteId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoteUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Note"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteStudentNote: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
                noteId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getRoom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Room"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    openPortal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PortalInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Portal"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    changePortalCode: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Portal"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    unlockPin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                studentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Portal"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    issuePins: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PinInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PINCards"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    signOutStudents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Portal"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    renumberStudents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenumberInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    addStudents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StudentsInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateStudent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                studentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StudentUpdateInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteStudent: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
                studentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClassroomDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listExams: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createExam: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCreateExamBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getExam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateExam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentUpdateExamBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteExam: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    copyExam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCopyBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    generateExam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentGenerationBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    stopExam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentExam"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getHealth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Health"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    claimInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClaimInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    previewInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreviewInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Preview"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    simulatePayment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Invoice"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getJournal: {
        parameters: {
            query: {
                month: string;
                classroomId?: string;
                subjectId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Journal"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    exportJournal: {
        parameters: {
            query: {
                month: string;
                classroomId?: string;
                subjectId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateTeachingLog: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LogBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TeachingLog"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteTeachingLog: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listLessonPlans: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCreateLessonPlanBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentUpdateLessonPlanBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteLessonPlan: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    copyLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCopyBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    generateLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentGenerationBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    stopLessonPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentLessonPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listMaterials: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MaterialList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createMaterial: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file?: string;
                    /**
                     * Format: uuid
                     * @description Dibuat klien, sehingga kiriman ulang tidak menambah materi kedua
                     */
                    id: string;
                    subjectId?: string;
                    text?: string;
                    title: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Material"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getMaterial: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MaterialDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateMaterial: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MaterialUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Material"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteMaterial: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    downloadMaterial: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    previewMaterialPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                page: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Cache-Control"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    connectGoogle: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConnectInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConnectOutputBody"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    unlinkGoogle: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-session"?: string;
                session?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    changePassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedIn"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listMedia: {
        parameters: {
            query: {
                kind: "reading" | "slides" | "visual" | "song";
                tab?: "all" | "drafts" | "ready";
                materialId?: string;
                q?: string;
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaLibrary"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    draftMedia: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DraftInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Media"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getMedia: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    generateMedia: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Media"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getMediaPicture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                position: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Cache-Control"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    redrawMediaPicture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                position: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Media"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getMediaSong: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                number: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Rekaman MP3 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "audio/mpeg": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GuruPlan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    checkoutPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Invoice"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getPlatform: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlatformOverview"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getAIBalance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProviderBalance"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listNpsnProofs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NpsnProofs"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    decideNpsnProof: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecisionInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    downloadNpsnProof: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listPlatformSchools: {
        parameters: {
            query?: {
                after?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlatformSchools"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateSchoolLimits: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LimitsInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlatformSchool"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    revokeNpsn: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updatePlatformSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SettingsInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlatformSettings"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getRoster: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Roster"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    signInStudent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: {
                "__Host-student_session"?: string;
                student_session?: string;
            };
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignInInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StudentSession"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSchedule: {
        parameters: {
            query: {
                year: number;
                semester: 1 | 2;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SlotList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createSlot: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SlotCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Slot"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateSlot: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SlotUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Slot"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteSlot: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Session"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    saveSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Session"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSchool: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateSchool: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    downloadArchive: {
        parameters: {
            query?: {
                format?: "json" | "xlsx";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listOfficialClasses: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createOfficialClass: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getOfficialClass: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateOfficialClass: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listAssessments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createAssessment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssessmentBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateAssessment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                assessmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssessmentUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getAttendance: {
        parameters: {
            query?: {
                /** @description Kosong untuk hari ini menurut zona sekolah */
                day?: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AttendanceDay"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    scanAttendanceCard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScanInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScanResult"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    openAttendanceSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AttendanceSession"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    closeAttendanceSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    saveAttendance: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AttendanceInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AttendanceDay"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    printAttendanceCards: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CardsInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CardSheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listJournals: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JournalList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createJournal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["JournalBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JournalList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateJournal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                journalId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["JournalUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JournalList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    addOfficialStudents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StudentsCreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateOfficialStudent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                studentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StudentUpdateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfficialClassDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    consentToSchool: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConsentInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listInvitations: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InvitationList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InviteInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SentInvitation"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    revokeInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    renewInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenewInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SentInvitation"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listLessonRecords: {
        parameters: {
            query: {
                academicYear: number;
                semester: 1 | 2;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LessonRecords"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listLibrary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Library"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    publishToLibrary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LibraryItem"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getLibraryItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LibraryDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    revokeLibraryItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    copyLibraryItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LibraryCopy"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getLibraryFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                name: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Gambar atau rekaman */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/octet-stream": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listMembers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    removeMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoleInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberView"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    leaveSchool: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listNotes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupervisionNotes"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    draftNote: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateInputBody1"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupervisionNote"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    acknowledgeNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReplyInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupervisionNote"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    shareNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupervisionNote"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    submitNpsnProof: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getOverview: {
        parameters: {
            query: {
                academicYear: number;
                semester: 1 | 2;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Overview"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSchoolPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Plan"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    checkoutSchoolPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Invoice"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listReports: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createReport: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateInputBody2"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Report"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getReport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateReport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReportEdit"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    exportReport: {
        parameters: {
            query?: {
                /** @description Tabel untuk CSV. Tanpa ini seluruh laporan diunduh sebagai Excel */
                table?: "summary" | "teachers" | "classes" | "submissions" | "notes";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    lockReport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReportEdit"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listSubmissions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SchoolSubmissions"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    submitWork: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NewSubmission"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SchoolSubmission"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSubmission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SchoolSubmissionDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    withdrawSubmission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SchoolSubmission"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getSubmissionFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                name: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Gambar atau rekaman */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/octet-stream": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getTimetable: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Timetable"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getTimetableDraft: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TimetableDraft"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    saveTimetableDraft: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DraftInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TimetableDraft"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    publishTimetable: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TimetableDraft"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createSchool: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["School"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listStudentTasks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StudentTasks"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getStudentTask: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StudentTaskDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    submitAttempt: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                attempt: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AttemptInputBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StudentTaskDetail"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getStudentPicture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                mediaId: string;
                position: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Cache-Control"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getStudentSong: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                mediaId: string;
                number: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Rekaman MP3 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "audio/mpeg": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getStudentSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StudentSession"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    signOutStudent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: {
                "__Host-student_session"?: string;
                student_session?: string;
            };
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    "Clear-Site-Data"?: string;
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listSubjects: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubjectList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createSubject: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubjectBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Subject"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    renameSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubjectBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Subject"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteSubject: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    listWorksheets: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentList"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    createWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCreateWorksheetBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    previewCrossword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CrosswordPreviewBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CrosswordGrid"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    updateWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentUpdateWorksheetBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    deleteWorksheet: {
        parameters: {
            query: {
                version: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    copyWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentCopyBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    generateWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentGenerationBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    stopWorksheet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentWorksheet"];
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
    getWorksheetPicture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    "Cache-Control"?: string;
                    "Content-Type"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string;
                };
            };
            /** @description Error */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                };
            };
        };
    };
}
