'use client';
// Potongan tampilan kecil yang dipakai bersama semua view panel admin.

// Satu view = satu <section class="view"> seperti di prototype. Semua view tetap
// ada di DOM dan hanya di-toggle lewat atribut hidden, jadi isian form tidak
// hilang saat berpindah menu.
export function View({ id, active, children }) {
  return (
    <section className="view" id={id} data-view={id} hidden={!active}>
      {children}
    </section>
  );
}

export function Tag({ tone = 'plain', children }) {
  return <span className={'tag tag--' + tone}>{children}</span>;
}

// Label status order/deposit: peta { label, tag } berasal dari lib/format.js.
export function Status({ map, value }) {
  const s = map(value);
  return <span className={'tag ' + s.tag}>{s.label}</span>;
}

export function EmptyRow({ span, children }) {
  return (
    <tr>
      <td colSpan={span} className="table__empty">{children}</td>
    </tr>
  );
}
