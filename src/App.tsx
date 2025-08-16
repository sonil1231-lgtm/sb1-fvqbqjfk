import React, { useEffect, useMemo, useState } from "react";

/**
 * 카테고리 네비게이션형 초간단 통신 메모 앱 (단일 파일)
 * 최초 화면: 카테고리 4개(김해/장유/진영/밀양) 큰 버튼
 * → 카테고리 들어가면 건물(현장명) 목록
 * → 목록 항목 터치하면 상세(통신실/관리사무소/열쇠수령/층간함체/특이사항)
 *
 * - 로컬스토리지 저장
 * - 카테고리별 추가/수정/삭제
 * - 의존성 없음(React 외)
 */

const CATS = ["김해", "장유", "진영", "밀양"];
const LS_KEY = "simple-netnotes.nav.v1";

function useLocalStorage(key, initial) {
  const [v, setV] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
  }, [key, v]);
  return [v, setV];
}

function newItem(category) {
  return {
    id: randomId(),
    category,
    siteName: "",
    region: "",
    room: "",
    office: "",
    keyHow: "",
    riser: "",
    notes: "",
    updatedAt: new Date().toISOString(),
  };
}

function randomId() {
  try {
    const a = new Uint8Array(8);
    crypto.getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return Math.random().toString(36).slice(2, 10);
  }
}

export default function App() {
  const [items, setItems] = useLocalStorage(LS_KEY, []);
  const [nav, setNav] = useState({ screen: "home" }); // {screen:"home"}|{screen:"list",cat}|{screen:"detail",id}
  const [draft, setDraft] = useState(null); // 편집/추가용
  const [editingId, setEditingId] = useState(null);
  const [q, setQ] = useState("");

  // 카테고리별 목록
  const listByCat = useMemo(() => {
    const map = Object.fromEntries(CATS.map(c => [c, []]));
    items.forEach(it => { if (map[it.category]) map[it.category].push(it); });
    CATS.forEach(c => map[c].sort((a,b)=>a.siteName.localeCompare(b.siteName)));
    return map;
  }, [items]);

  const counts = useMemo(() => Object.fromEntries(CATS.map(c => [c, listByCat[c]?.length || 0])), [listByCat]);

  function goHome() { setNav({ screen: "home" }); setQ(""); setDraft(null); setEditingId(null); }
  function openCat(cat) { setNav({ screen: "list", cat }); setQ(""); setDraft(null); setEditingId(null); }
  function openDetail(id) { setNav({ screen: "detail", id }); setDraft(null); setEditingId(null); }

  function startAdd(cat) { setDraft(newItem(cat)); setEditingId(null); }
  function startEdit(item) { setDraft({ ...item }); setEditingId(item.id); }

  function saveDraft() {
    const d = { ...(draft || {}) };
    if (!d.category) return alert("카테고리를 선택하세요.");
    if (!d.siteName.trim()) return alert("현장명을 입력하세요.");
    if (!d.room.trim()) return alert("통신실 위치를 입력하세요.");
    d.updatedAt = new Date().toISOString();

    if (editingId) {
      setItems(items.map(x => x.id === editingId ? d : x));
      setDraft(null);
      setEditingId(null);
      openDetail(d.id);
    } else {
      setItems([d, ...items]);
      setDraft(null);
      setEditingId(null);
      openDetail(d.id);
    }
  }

  function remove(id) {
    if (!confirm("삭제할까요?")) return;
    setItems(items.filter(x => x.id !== id));
    goHome();
  }

  function fmt(iso) { try { return new Date(iso).toLocaleString(); } catch { return iso || "-"; } }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-2">
          <button onClick={goHome} className="px-2 py-1 text-sm border rounded-xl bg-white">홈</button>
          <h1 className="text-lg font-semibold">통신 메모</h1>
          <div className="ml-auto text-xs text-gray-500">로컬 저장 · 오프라인</div>
        </div>
      </header>

      {/* 화면 전환 */}
      {nav.screen === "home" && (
        <HomeScreen counts={counts} onOpen={openCat} />
      )}

      {nav.screen === "list" && (
        <ListScreen
          cat={nav.cat}
          list={listByCat[nav.cat] || []}
          q={q}
          setQ={setQ}
          onAdd={() => startAdd(nav.cat)}
          onOpen={openDetail}
          onEdit={startEdit}
        >
          {draft && (
            <EditorForm
              draft={draft}
              setDraft={setDraft}
              onCancel={() => setDraft(null)}
              onSave={saveDraft}
            />
          )}
        </ListScreen>
      )}

      {nav.screen === "detail" && (
        <DetailScreen
          item={items.find(x => x.id === nav.id)}
          onBack={() => openCat(items.find(x => x.id === nav.id)?.category || CATS[0])}
          onEdit={startEdit}
          onDelete={() => remove(nav.id)}
        >
          {draft && (
            <div className="mt-3">
              <EditorForm
                draft={draft}
                setDraft={setDraft}
                onCancel={() => setDraft(null)}
                onSave={saveDraft}
              />
            </div>
          )}
        </DetailScreen>
      )}
    </div>
  );
}

function HomeScreen({ counts, onOpen }) {
  return (
    <main className="max-w-4xl mx-auto px-4 py-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {CATS.map(cat => (
          <button
            key={cat}
            onClick={() => onOpen(cat)}
            className="h-28 rounded-2xl border bg-white flex flex-col items-center justify-center text-2xl font-semibold hover:bg-gray-50 transition-colors"
          >
            <span>{cat}</span>
            <span className="text-xs text-gray-500 mt-1">{counts[cat] || 0}건</span>
          </button>
        ))}
      </div>
    </main>
  );
}

function ListScreen({ cat, list, q, setQ, onAdd, onOpen, onEdit, children }) {
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(it => [it.siteName, it.room, it.office, it.keyHow, it.riser, it.notes].join(" ").toLowerCase().includes(needle));
  }, [list, q]);

  return (
    <main className="max-w-4xl mx-auto px-4 py-4 grid gap-3">
      <div className="flex items-center gap-2">
        <div className="text-base font-semibold">{cat}</div>
        <div className="ml-auto flex items-center gap-2">
          <input
            className="border rounded-xl px-3 py-1.5 text-sm w-56"
            placeholder="검색(현장명/내용)"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <button onClick={onAdd} className="px-3 py-1.5 text-sm border rounded-xl bg-white">새 메모</button>
        </div>
      </div>

      {children}

      <section className="grid gap-2">
        <div className="text-sm text-gray-500">총 {filtered.length}건</div>
        {filtered.length === 0 && <div className="text-sm text-gray-500">등록된 메모가 없습니다.</div>}
        {filtered.map(it => (
          <button key={it.id} onClick={() => onOpen(it.id)} className="text-left rounded-2xl border bg-white p-3 w-full hover:bg-gray-50 transition-colors">
            <div className="flex items-center gap-2">
              <div className="font-medium mr-auto">{it.siteName}</div>
              <div className="text-xs text-gray-500">업데이트 {new Date(it.updatedAt).toLocaleDateString()}</div>
              <span onClick={(e)=>{ e.stopPropagation(); onEdit(it); }} className="px-2 py-1 text-xs border rounded-xl bg-white hover:bg-gray-50">수정</span>
            </div>
            <div className="text-sm text-gray-600 mt-1 truncate">통신실: {it.room || '-'} / 관리사무소: {it.office || '-'}</div>
          </button>
        ))}
      </section>
    </main>
  );
}

function DetailScreen({ item, onBack, onEdit, onDelete, children }) {
  if (!item) return (
    <main className="max-w-4xl mx-auto px-4 py-6">
      <div className="text-sm text-gray-500">항목을 찾을 수 없습니다.</div>
      <button onClick={onBack} className="mt-3 px-3 py-1.5 text-sm border rounded-xl bg-white">뒤로</button>
    </main>
  );
  const fmt = (iso) => { try { return new Date(iso).toLocaleString(); } catch { return iso || '-'; } };
  return (
    <main className="max-w-3xl mx-auto px-4 py-6 grid gap-3">
      <div className="flex items-center gap-2">
        <button onClick={onBack} className="px-3 py-1.5 text-sm border rounded-xl bg-white">{item.category} 목록</button>
        <div className="ml-2 text-base font-semibold">{item.siteName}</div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={()=>onEdit(item)} className="px-3 py-1.5 text-sm border rounded-xl bg-white">수정</button>
          <button onClick={onDelete} className="px-3 py-1.5 text-sm border rounded-xl bg-white">삭제</button>
        </div>
      </div>

      {children}

      <div className="rounded-2xl border bg-white p-3 grid md:grid-cols-2 gap-2 text-sm">
        <KV k="통신실 위치" v={item.room} />
        <KV k="관리사무소 위치" v={item.office} />
        <KV k="열쇠수령 방법" v={item.keyHow} />
        <KV k="층간함체 위치" v={item.riser} />
        <KV k="건물 특이사항" v={item.notes} />
        <KV k="업데이트" v={fmt(item.updatedAt)} />
      </div>
    </main>
  );
}

function EditorForm({ draft, setDraft, onCancel, onSave }) {
  return (
    <div className="rounded-2xl border bg-white p-3 grid gap-3">
      <div className="grid md:grid-cols-3 gap-3">
        <label className="grid gap-1 text-sm">
          <span className="text-gray-600">카테고리 *</span>
          <select className="border rounded-xl px-3 py-2" value={draft.category} onChange={e=>setDraft({ ...draft, category: e.target.value })}>
            {CATS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm md:col-span-2">
          <span className="text-gray-600">현장명 *</span>
          <input className="border rounded-xl px-3 py-2" value={draft.siteName} onChange={e=>setDraft({ ...draft, siteName: e.target.value })} placeholder="예) ○○센터/○○아파트" />
        </label>
      </div>
      <Row label="통신실 위치" required value={draft.room} onChange={v=>setDraft({ ...draft, room: v })} placeholder="예) 본관 B2-05, 문 왼쪽" />
      <Row label="관리사무소 위치" value={draft.office} onChange={v=>setDraft({ ...draft, office: v })} placeholder="예) 1층 안내데스크 뒤 사무실" />
      <Row label="열쇠수령 방법" value={draft.keyHow} onChange={v=>setDraft({ ...draft, keyHow: v })} placeholder="예) 관리사무소 방문, 신분증 맡기고 수령" />
      <Row label="층간함체 위치" value={draft.riser} onChange={v=>setDraft({ ...draft, riser: v })} placeholder="예) 각 층 비상계단 앞 함체" />
      <Row label="건물 특이사항" rows={3} value={draft.notes} onChange={v=>setDraft({ ...draft, notes: v })} placeholder="예) 야간엔 경비실 연락 필요" />

      <div className="flex gap-2 pt-1">
        <button onClick={onSave} className="px-4 py-2 border rounded-xl bg-black text-white">저장</button>
        <button onClick={onCancel} className="px-4 py-2 border rounded-xl bg-white">취소</button>
      </div>
    </div>
  );
}

function Row({ label, value, onChange, placeholder, required=false, rows=2 }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-gray-600">{label}{required && <span className="text-red-500"> *</span>}</span>
      <textarea className="border rounded-xl px-3 py-2" rows={rows} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

function KV({ k, v }) {
  return (
    <div>
      <div className="text-gray-500">{k}</div>
      <div className="whitespace-pre-wrap">{v || "-"}</div>
    </div>
  );
}