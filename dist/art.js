// Local interface artwork. Each sprig has three leaves that pivot independently.
const Art=(()=>{
  const icons={
    sliders:'M4 7h8m4 0h4M4 17h4m4 0h8M16 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-4 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    home:'M3 10 12 3l9 7v9a1.5 1.5 0 0 1-1.5 1.5H15v-7H9v7H4.5A1.5 1.5 0 0 1 3 19Z',
    chat:'M3 19.7l.9-4A8.6 8.6 0 0 1 2.8 11C2.8 6.5 7 3 12 3s9.2 3.5 9.2 8-4 8.1-9.2 8.1a11 11 0 0 1-4.8-1L3 19.7ZM8 9h8M8 13h5',
    playgame:'M8.4 5h7.2c3 0 4.4 2 5.1 5.8l1 6c.4 3-2.3 4.3-4.2 2.3L14.7 16H9.3l-2.8 3.1c-1.9 2-4.6.7-4.2-2.3l1-6C4 7 5.4 5 8.4 5ZM6 10.8h4m-2-2v4m7-1.8h.12m2.2-2.2h.12',
    progress:"M4 20V10m6 10V4m6 16v-7m5 7H2", checkin:"M2 12h5l3-8 4 16 3-8h5",catchup:"M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2",
    today:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 14h2v2H8z',
    library:'M3 4v16m4-16v16m4-16v16m4-15 5 14',
    schedule:'M3 6h18v14H3zM7 3v5m10-5v5M3 11h18m-13 4h1m3 0h1m3 0h.1',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    person:'M8.2 7.5a3.8 3.8 0 1 0 7.6 0 3.8 3.8 0 1 0-7.6 0ZM4.5 20a7.5 6 0 0 1 15 0',
    help:'M21.4 12a9.4 9.4 0 1 1-18.8 0 9.4 9.4 0 1 1 18.8 0ZM9.2 9a2.9 2.9 0 1 1 4.4 2.45c-1 .6-1.6 1-1.6 2.4m0 3h.01',
    plus:'M5 12h14m-7-7v14',close:'m6 6 12 12M18 6 6 18',more:'M5 11a1 1 0 1 1-.01 0M12 11a1 1 0 1 1-.01 0M19 11a1 1 0 1 1-.01 0',
    morning:'M2 18h20M4 21h16M6 18a6 6 0 0 1 12 0M2 12l2 1m2-6 1 2m11-2-1 2m5 3-2 1M12 8V2m-3 3 3-3 3 3',
    afternoon:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
    evening:'M20.5 14.4A9 9 0 0 1 9.6 3.5a9 9 0 1 0 10.9 10.9ZM17 2v6m-3-3h6',
    headphones:'M3 15v-3a9 9 0 1 1 18 0v3M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2Z',
    audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
    picture:'M5 3.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM3.5 18l5-5 3.5 3.5 4.5-5 4 4M9.8 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
    video:'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm5 4 5 3-5 3Z',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
    note:'M6 2.8h8L20 9v11a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v6h6M8 13h8m-8 4h6',
    link:'M9 15l6-6m-4.5-3.5 1.6-1.6a5.7 5.7 0 0 1 8 8l-2 2m-4.6 4.6-1.6 1.6a5.7 5.7 0 0 1-8-8l2-2',
    sparkle:'M10 3Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-10ZM18 2v6m-3-3h6',
    copy:'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM15 5V3H3v12h2',
    check:'m4 12 5 5L20 6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',
    edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4',trash:'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    leaf:'M3 21q2-8 12-12M6 17C1 7 12 4 21 3c0 8-2 18-15 14Z',menu:'M4 6h16M4 12h16M4 18h16'
  }
  const icon=(name,size=20)=>'<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(icons[name]||icons.note)+'"/></svg>'
  // Use the three existing photographs in one shared texture: the forest in the
  // morning, rolling fields in the afternoon, and a night sky in the evening.
  const books=()=>'<img src="artwork/material-books.webp" class="books" width="320" height="320" alt="" draggable="false">'
  const sprig=()=>'<span class="sprig" aria-hidden="true"><i></i><i></i><i></i></span>'
  return {icon,books,sprig}
})()
