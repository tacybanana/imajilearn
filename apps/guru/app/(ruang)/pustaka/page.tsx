import type { Metadata } from "next";
import { MyLibrary } from "./my-library";

export const metadata: Metadata = { title: "Pustaka Bersama Sekolah" };

export default function LibraryPage() {
  return (
    <div className="stack">
      <h1>Pustaka Bersama Sekolah</h1>
      <MyLibrary />
    </div>
  );
}
