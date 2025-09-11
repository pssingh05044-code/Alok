// Modern JS for functionality (no external libs required)
// Keeps the same features as your prototype but cleaned up.

const STRINGS = {
  en: {
    hello: "Hello! I'm your crop advisor. Ask me anything.",
    wxLoading: "Fetching weather…",
    wxNoData: "No data yet. Click \"Use GPS\" or enter a place.",
    advisorySample: "Based on current weather and your soil, consider sowing maize next week."
  },
  hi: {
    hello: "नमस्ते! मैं आपका फसल सलाहकार हूँ।  कुछ भी पूछें।",
    wxLoading: "मौसम डेटा ला रहा हूँ…",
    wxNoData: "अभी डेटा नहीं है। \"GPS उपयोग करें\" क्लिक करें या जगह डालें।",
    advisorySample: "मौजूदा मौसम व मिट्टी के आधार पर अगले सप्ताह मक्का बोना उचित होगा।"
  },
  pa: {
    hello: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ ਫਸਲ ਸਲਾਹਕਾਰ ਹਾਂ। ਜੋ ਮਰਜ਼ੀ ਪੁੱਛੋ।",
    wxLoading: "ਮੌਸਮ ਡਾਟਾ ਲਿਆ ਜਾ ਰਿਹਾ ਹੈ…",
    wxNoData: "ਹਾਲੇ ਡਾਟਾ ਨਹੀਂ। \"GPS ਵਰਤੋ\" ਤੇ ਕਲਿੱਕ ਕਰੋ ਜਾਂ ਥਾਂ ਦਿਓ।",
    advisorySample: "ਮੌਸਮ ਅਤੇ ਮਿੱਟੀ ਅਨੁਸਾਰ ਅਗਲੇ ਹਫ਼ਤੇ ਮੱਕੀ ਵੱਢਣ ਦੀ ਸਿਫ਼ਾਰਿਸ਼ ਹੈ।"
  }
};

const state = { lang: "en", coords: null, wx: null, mandi: [] };
const $ = s => document.querySelector(s);
const chatLog = $("#chatLog");

function t(key) { return (STRINGS[state.lang] && STRINGS[state.lang][key]) || STRINGS.en[key] || key }

function addMsg(text, who = 'bot') {
  const div = document.createElement('div');
  div.className = 'msg ' + who;
  div.textContent = text;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}

addMsg(t('hello'), 'bot');

// Voice
const micBtn = $('#micBtn');
const speakBtn = $('#speakBtn');
let recognition = null;
if (window.webkitSpeechRecognition || window.SpeechRecognition) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new Rec();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-IN';
  recognition.onresult = (e) => {
    const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
    $('#chatInput').value = transcript;
  };
} else if (micBtn) {
  micBtn.style.display = 'none';
}
if (micBtn) micBtn.addEventListener('click', () => recognition && recognition.start());
if (speakBtn) speakBtn.addEventListener('click', () => {
  const last = chatLog.querySelector('.msg.bot:last-child');
  if (!last) return;
  const u = new SpeechSynthesisUtterance(last.textContent);
  u.lang = state.lang === 'hi' ? 'hi-IN' : state.lang === 'pa' ? 'pa-IN' : 'en-IN';
  speechSynthesis.speak(u);
});

// Chat interactions
$('#sendBtn').addEventListener('click', handleSend);
$('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') handleSend(); });

function handleSend() {
  const text = $('#chatInput').value.trim();
  if (!text) return;
  addMsg(text, 'user'); $('#chatInput').value = '';
  const lower = text.toLowerCase();
  if (lower.includes('weather') || lower.includes('rain') || lower.includes('barish')) replyWeather();
  else if (lower.includes('price') || lower.includes('mandi') || lower.includes('bhav')) replyMandi();
  else if (lower.includes('fertilizer') || lower.includes('urea') || lower.includes('npk')) replyFertilizer();
  else if (lower.includes('crop') || lower.includes('sowing')) replyCrop();
  else addMsg(t('advisorySample'), 'bot');
}

function replyWeather() {
  const w = state.wx;
  if (!w) { addMsg('Weather not loaded yet. Click Use GPS or enter a place.'); return }
  addMsg(`Today: ${w.summary}. Temp ${w.temp_min}–${w.temp_max}°C. Rain ${w.rain_prob}%. Wind ${w.wind} km/h.`, 'bot');
}
function replyMandi() {
  if (!state.mandi.length) { addMsg('Mandi data not loaded yet. Choose crop & state, then ↻.'); return }
  const top = state.mandi[0];
  addMsg(`Modal price for ${top.commodity} in ${top.market}: ₹${top.modal}/qtl (min ₹${top.min}, max ₹${top.max}).`, 'bot');
}
function replyFertilizer() {
  const soil = readSoil();
  const rec = fertilizerAdvice(soil);
  addMsg(`Fertilizer plan → Basal: ${rec.basal}. Top dress: ${rec.topdress}. Tip: ${rec.tip}`, 'bot');
}
function replyCrop() {
  const soil = readSoil();
  const w = state.wx;
  const crops = cropRecommend(soil, w);
  addMsg(`Suggested crops now: ${crops.slice(0, 3).join(', ')}. (pH ${soil.pH || '?'}, type ${soil.type}).`, 'bot');
}

// Weather demo
$('#useGPS').addEventListener('click', () => {
  if (!navigator.geolocation) { return alert('Geolocation not supported') }
  $('#wx').textContent = t('wxLoading');
  navigator.geolocation.getCurrentPosition(pos => {
    state.coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    loadWeather();
  }, () => { $('#wx').textContent = 'Location permission denied.' });
});
$('#refreshWx').addEventListener('click', loadWeather);

function loadWeather() {
  const q = $('#locationInput').value.trim();
  if (!state.coords && !q) { $('#wx').textContent = t('wxNoData'); return }
  // demo data — replace with real API later
  const demo = {
    summary: 'Partly cloudy', temp_min: 24, temp_max: 33, rain_prob: 35, wind: 12,
    alerts: [{ type: 'Rain', msg: 'Light rain expected tomorrow evening.' }, { type: 'Heat', msg: 'High UV between 12–2 PM.' }]
  };
  state.wx = demo;
  $('#wx').innerHTML = `<strong>${demo.summary}</strong> • ${demo.temp_min}–${demo.temp_max}°C • Rain ${demo.rain_prob}% • Wind ${demo.wind} km/h`;
  const list = $('#alerts'); list.innerHTML = '';
  demo.alerts.forEach(a => { const li = document.createElement('li'); li.textContent = `${a.type}: ${a.msg}`; list.appendChild(li) });
}

// Mandi demo
const crops = ['Wheat', 'Rice', 'Maize', 'Cotton', 'Mustard', 'Sugarcane', 'Potato', 'Onion'];
const states = ['Punjab', 'Haryana', 'UP', 'Rajasthan', 'Maharashtra', 'MP'];
const cropSelect = $('#cropSelect'); const stateSelect = $('#stateSelect');
crops.forEach(c => { const o = document.createElement('option'); o.value = o.textContent = c; cropSelect.appendChild(o) });
states.forEach(s => { const o = document.createElement('option'); o.value = o.textContent = s; stateSelect.appendChild(o) });

$('#refreshMandi').addEventListener('click', () => {
  const c = cropSelect.value, s = stateSelect.value;
  let rows = [];
  if (c === "Wheat" && s === "Punjab") {
    rows = [
      { commodity: "Wheat", market: "Ludhiana", min: 2250, max: 2600, modal: 2450 },
      { commodity: "Wheat", market: "Amritsar", min: 2300, max: 2650, modal: 2480 },
      { commodity: "Wheat", market: "Patiala", min: 2200, max: 2550, modal: 2400 },
    ];
  } else {
    rows = [{ commodity: c, market: `${s} – Example Market`, min: 2000, max: 2500, modal: 2250 }];
  }
  state.mandi = rows;
  const body = $('#mandiBody'); body.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.commodity}</td><td>${r.market}</td><td>₹${r.min}</td><td>₹${r.max}</td><td><strong>₹${r.modal}</strong></td>`;
    body.appendChild(tr);
  });
});

// Soil & recommendations
function readSoil() {
  return {
    type: $('#soilType').value,
    pH: parseFloat($('#soilPH').value) || null,
    N: parseFloat($('#soilN').value) || null,
    P: parseFloat($('#soilP').value) || null,
    K: parseFloat($('#soilK').value) || null,
  }
}
function cropRecommend(soil, wx) {
  const list = [];
  const ph = soil.pH;
  const t = soil.type;
  if (!ph || (ph >= 6.0 && ph <= 7.5)) list.push('Wheat', 'Rice', 'Maize', 'Vegetables');
  if (ph && ph < 6.0) list.push('Potato', 'Tea', 'Pineapple');
  if (ph && ph > 7.5) list.push('Barley', 'Cotton', 'Sorghum');
  if (t === 'clay') list.push('Paddy', 'Mustard');
  if (t === 'sandy') list.push('Groundnut', 'Millets');
  if (wx && wx.rain_prob > 50) list.push('Paddy (rain-fed)');
  return Array.from(new Set(list));
}
function fertilizerAdvice(soil) {
  const target = soil.N && soil.P && soil.K ? { N: soil.N, P: soil.P, K: soil.K } : { N: 120, P: 60, K: 40 };
  const basal = `N:${Math.round(target.N * 0.3)} P:${Math.round(target.P)} K:${Math.round(target.K * 0.5)}`;
  const top = `N:${Math.round(target.N * 0.7)} split into 2 doses`;
  const tip = soil.pH && soil.pH > 7.8 ? 'Add gypsum or organic matter to lower sodicity.' : 'Use farmyard manure to improve structure.';
  return { basal, topdress: top, tip };
}

$('#recommendBtn').addEventListener('click', () => {
  const soil = readSoil(); const wx = state.wx;
  const crops = cropRecommend(soil, wx);
  const fert = fertilizerAdvice(soil);
  $('#recommendation').innerHTML = `
    <div><strong>Recommended crops:</strong> ${crops.join(', ') || '—'}</div>
    <div class="mt8"><strong>Fertilizer plan:</strong> Basal → ${fert.basal}; Top dress → ${fert.topdress}</div>
    <div class="muted mt8">${fert.tip}</div>
  `;
});

// Pest image preview + demo detection
const imgInput = $('#imgInput'); const imgPreview = $('#imgPreview');
if (imgInput) imgInput.addEventListener('change', () => {
  const file = imgInput.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  imgPreview.src = url;
  imgPreview.classList.remove('hidden');
});
$('#detectBtn').addEventListener('click', async () => {
  const file = imgInput && imgInput.files && imgInput.files[0];
  if (!file) { return alert('Upload a leaf/plant photo first') }
  $('#detectStatus').textContent = 'Analyzing…';
  // Demo result (replace with real model call)
  setTimeout(() => {
    const data = { label: 'Leaf Blight', confidence: 0.82, remedy: 'Spray Mancozeb 0.25% in evening; remove infected leaves; avoid overhead irrigation before rain.' };
    $('#detectResult').innerHTML = `<div><strong>${data.label}</strong> (confidence ${(data.confidence * 100).toFixed(0)}%)</div><div class="muted">${data.remedy}</div>`;
    $('#detectStatus').textContent = '';
    addMsg(`Pest check: ${data.label}. ${data.remedy}`, 'bot');
  }, 900);
});

// Lang change
$('#lang').addEventListener('change', e => {
  state.lang = e.target.value;
  addMsg(t('hello'), 'bot');
});

// Roadmap generator
(function RoadmapModule() {
  const cropSel = document.getElementById('cropSelectRoadmap');
  const startInput = document.getElementById('startDate');
  const genBtn = document.getElementById('generateBtn');
  const out = document.getElementById('roadmap');
  if (!genBtn || !startInput || !out || !cropSel) return;

  const PROFILES = {
    wheat: { name: "Wheat", tasks: ["Soil prep & sowing", "Irrigation", "1st fertilizer", "Weed control", "Pest check", "Top dressing", "Irrigation", "Flower care", "Harvest"] },
    maize: { name: "Maize", tasks: ["Land prep", "Sowing", "Germination check", "Weeding", "1st fertilizer", "Irrigation", "Pest monitoring", "Top dressing", "Harvest prep"] },
    rice: { name: "Rice", tasks: ["Nursery prep", "Transplanting", "Irrigation", "1st fertilizer", "Weeding", "Pest check", "Panicle initiation", "Flowering", "Harvest"] }
  };

  function addDays(date, days) { const d = new Date(date.valueOf()); d.setDate(d.getDate() + days); return d; }
  function fmtDate(d) { return `${("0" + d.getDate()).slice(-2)}-${("0" + (d.getMonth() + 1)).slice(-2)}-${d.getFullYear()}`; }

  genBtn.addEventListener('click', () => {
    const crop = cropSel.value || 'wheat';
    const startStr = startInput.value;
    if (!startStr) { out.innerHTML = `<div style="color:#ffdddd;background:rgba(255, 0, 0, 0.25);padding:8px;border-radius:6px">Please choose a start date.</div>`; return; }
    const startDate = new Date(startStr + 'T00:00:00');
    const profile = PROFILES[crop] || PROFILES['wheat'];
    const totalWeeks = 12;
    let html = `<div class="roadmap-grid">`;
    for (let w = 0; w < totalWeeks; w++) {
      const s = addDays(startDate, w * 7);
      const e = addDays(startDate, w * 7 + 6);
      const task = profile.tasks[w] || "General care: irrigation, weed control, pest check";
      html += `<div class="roadmap-week"><div style="font-weight:700">Week ${w + 1}</div><div style="font-size:12px;color:rgba(255,255,255,0.8)">${fmtDate(s)} — ${fmtDate(e)}</div><div style="margin-top:8px;color:#eafaf0">${task}</div></div>`;
    }
    html += `</div><div style="margin-top:10px;color:#dff7e8">Note: This is a general roadmap. Adjust as per local conditions.</div>`;
    out.innerHTML = html;
    out.scrollIntoView({ behavior: 'smooth' });
  });
})();
