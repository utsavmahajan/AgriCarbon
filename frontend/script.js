// Data Constants
const INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh",
  "Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka",
  "Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram",
  "Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi","Jammu & Kashmir",
  "Ladakh","Puducherry"
];

const STATE_COORDS = {
  "Maharashtra": { lat: 19.75, lng: 75.71 },
  "Punjab": { lat: 31.14, lng: 75.34 },
  "Uttar Pradesh": { lat: 26.85, lng: 80.91 },
  "Madhya Pradesh": { lat: 22.97, lng: 78.65 },
  "Rajasthan": { lat: 27.02, lng: 74.22 },
  "Gujarat": { lat: 22.25, lng: 71.19 },
  "Karnataka": { lat: 15.31, lng: 75.71 },
  "Tamil Nadu": { lat: 11.12, lng: 78.66 },
  "West Bengal": { lat: 22.98, lng: 87.85 },
  "Andhra Pradesh": { lat: 15.91, lng: 79.74 },
  "Bihar": { lat: 25.09, lng: 85.31 },
  "Haryana": { lat: 29.05, lng: 76.09 },
  "Odisha": { lat: 20.94, lng: 85.09 },
  "Telangana": { lat: 17.84, lng: 79.01 },
  "Kerala": { lat: 10.85, lng: 76.27 },
};

const BASE_CV = 72;
const BASE_DRIVERS = [
  { name: "Annual Rainfall", impact: 42, color: "#3b82f6" },
  { name: "Aridity Index", impact: 31, color: "#f59e0b" },
  { name: "Clay Content", impact: 27, color: "#10b981" },
];

// App State
let appState = {
  inputMode: "map",
  state: "",
  lat: "",
  lng: "",
  rainfall: 0,
  tempShift: 0,
  baseSoc: 0, // Will hold the real value from FastAPI
  result: null,
  analyzing: false,
  tab: "results",
  chatMessages: [
    { role: "assistant", content: "Hello! I'm EVA, your Carbon Policy Intelligence assistant. Drop a pin or select a location to get started, and I'll interpret the soil carbon results for you." }
  ],
  chatLoading: false
};

// Math Helpers for Scenario Simulation (Applies changes to the REAL AutoGluon prediction)
function applyScenarioModifiers(baseSoc, rainfall, tempShift) {
  if (!baseSoc) return 0;
  const rainFactor = 1 + rainfall / 100 * 0.18;
  const tempFactor = 1 - tempShift * 0.04;
  return +(baseSoc * rainFactor * tempFactor).toFixed(1);
}

function computeCV(rainfall, tempShift) {
  return Math.max(20, Math.min(100, BASE_CV - rainfall * 0.3 + tempShift * 2));
}

// DOM Elements
const els = {
  btnMap: document.getElementById('btn-map'),
  btnForm: document.getElementById('btn-form'),
  mapContainer: document.getElementById('map-container'),
  formContainer: document.getElementById('form-container'),
  stateSelect: document.getElementById('state-select'),
  inputLat: document.getElementById('input-lat'),
  inputLng: document.getElementById('input-lng'),
  dispLat: document.getElementById('disp-lat'),
  dispLng: document.getElementById('disp-lng'),
  mapCoordsDisp: document.getElementById('map-coords-display'),
  svgMapWrap: document.getElementById('svg-map-wrap'),
  mapPinGroup: document.getElementById('map-pin-group'),
  pinCoordsText: document.getElementById('pin-coords-text'),
  btnAnalyze: document.getElementById('btn-analyze'),
  btnAnalyzeContent: document.getElementById('btn-analyze-content'),
  sliderRain: document.getElementById('slider-rain'),
  sliderTemp: document.getElementById('slider-temp'),
  labelRain: document.getElementById('label-rain'),
  labelTemp: document.getElementById('label-temp'),
  liveRecalc: document.getElementById('live-recalc-alert'),
  tabResults: document.getElementById('tab-results'),
  tabDrivers: document.getElementById('tab-drivers'),
  viewResults: document.getElementById('view-results'),
  viewDrivers: document.getElementById('view-drivers'),
  resultsEmpty: document.getElementById('results-empty'),
  resultsLoading: document.getElementById('results-loading'),
  resultsData: document.getElementById('results-data'),
  gaugePath: document.getElementById('gauge-path'),
  gaugeLine: document.getElementById('gauge-line'),
  gaugeText: document.getElementById('gauge-text'),
  cvLabel: document.getElementById('cv-label'),
  cvBar: document.getElementById('cv-bar'),
  cvVal1: document.getElementById('cv-val1'),
  cvVal2: document.getElementById('cv-val2'),
  statsGrid: document.getElementById('stats-grid'),
  btnRefresh: document.getElementById('btn-refresh'),
  driversChart: document.getElementById('drivers-chart'),
  driversLegend: document.getElementById('drivers-legend'),
  driversEmpty: document.getElementById('drivers-empty-text'),
  chatMessages: document.getElementById('chat-messages'),
  chatInput: document.getElementById('chat-input'),
  btnSendChat: document.getElementById('btn-send-chat'),
  btnDownloadPdf: document.getElementById('btn-download-pdf')
};

// Initialize App
function init() {
  lucide.createIcons();
  
  // Populate State Dropdown
  INDIAN_STATES.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    els.stateSelect.appendChild(opt);
  });

  // Map Dots
  const dots = [{x:190,y:80,name:"PB"},{x:220,y:90,name:"UP"},{x:200,y:110,name:"MP"},{x:195,y:135,name:"MH"},{x:185,y:155,name:"KA"},{x:175,y:90,name:"RJ"},{x:215,y:140,name:"AP"}];
  const mapDotsGroup = document.getElementById('map-dots');
  dots.forEach(d => {
    mapDotsGroup.innerHTML += `
      <g>
        <circle cx="${d.x}" cy="${d.y}" r="3" fill="rgba(59,130,246,0.6)" />
        <text x="${d.x+5}" y="${d.y+3}" fill="rgba(148,163,184,0.7)" font-size="6">${d.name}</text>
      </g>`;
  });

  // Attach Listeners
  els.btnMap.addEventListener('click', () => setInputMode('map'));
  els.btnForm.addEventListener('click', () => setInputMode('form'));
  els.stateSelect.addEventListener('change', (e) => handleStateChange(e.target.value));
  els.inputLat.addEventListener('input', (e) => handleInputLatLng('lat', e.target.value));
  els.inputLng.addEventListener('input', (e) => handleInputLatLng('lng', e.target.value));
  els.svgMapWrap.addEventListener('click', handleMapClick);
  els.btnAnalyze.addEventListener('click', analyze);
  els.btnRefresh.addEventListener('click', analyze);
  els.sliderRain.addEventListener('input', (e) => handleSliderChange('rainfall', e.target.value));
  els.sliderTemp.addEventListener('input', (e) => handleSliderChange('tempShift', e.target.value));
  els.tabResults.addEventListener('click', () => setTab('results'));
  els.tabDrivers.addEventListener('click', () => setTab('drivers'));
  els.btnSendChat.addEventListener('click', sendChatMessage);
  els.chatInput.addEventListener('keydown', (e) => { if(e.key === 'Enter') sendChatMessage() });
  els.btnDownloadPdf.addEventListener('click', generatePDF);
  renderChat();
  updateUI();
}

// Logic Functions
function setInputMode(mode) {
  appState.inputMode = mode;
  els.btnMap.className = `px-3 py-1.5 flex items-center gap-1.5 transition-colors ${mode === 'map' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'}`;
  els.btnForm.className = `px-3 py-1.5 flex items-center gap-1.5 transition-colors ${mode === 'form' ? 'bg-blue-500/20 text-blue-300' : 'text-slate-400 hover:text-slate-200'}`;
  
  if (mode === 'map') {
    els.mapContainer.classList.remove('hidden');
    els.formContainer.classList.add('hidden');
  } else {
    els.mapContainer.classList.add('hidden');
    els.formContainer.classList.remove('hidden');
  }
}

function handleStateChange(state) {
  appState.state = state;
  if (STATE_COORDS[state]) {
    appState.lat = STATE_COORDS[state].lat.toFixed(4);
    appState.lng = STATE_COORDS[state].lng.toFixed(4);
    els.inputLat.value = appState.lat;
    els.inputLng.value = appState.lng;
  }
  updateUI();
}

function handleInputLatLng(type, val) {
  appState[type] = val;
  updateUI();
}

function handleMapClick(e) {
  const rect = els.svgMapWrap.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const w = rect.width, h = rect.height;
  
  const lat = +(28 - (y / h) * 20).toFixed(4);
  const lng = +(68 + (x / w) * 20).toFixed(4);
  
  appState.lat = lat;
  appState.lng = lng;
  
  const pinX = (x / w) * 400;
  const pinY = (y / h) * 260;
  
  els.mapPinGroup.setAttribute('transform', `translate(${pinX}, ${pinY})`);
  els.mapPinGroup.style.display = 'block';
  els.pinCoordsText.textContent = `${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E`;
  
  els.dispLat.textContent = `${lat}°N`;
  els.dispLng.textContent = `${lng}°E`;
  els.mapCoordsDisp.classList.remove('hidden');
  els.mapCoordsDisp.classList.add('flex');
  
  updateUI();
}

function handleSliderChange(type, val) {
  appState[type] = Number(val);
  
  if (type === 'rainfall') {
    els.labelRain.textContent = `${appState.rainfall > 0 ? '+' : ''}${appState.rainfall}%`;
    els.labelRain.className = `text-xs font-mono font-semibold ${appState.rainfall > 0 ? "text-blue-400" : appState.rainfall < 0 ? "text-red-400" : "text-slate-400"}`;
  } else {
    els.labelTemp.textContent = `${appState.tempShift > 0 ? '+' : ''}${appState.tempShift}°C`;
    els.labelTemp.className = `text-xs font-mono font-semibold ${appState.tempShift > 0 ? "text-orange-400" : appState.tempShift < 0 ? "text-cyan-400" : "text-slate-400"}`;
  }
  
  if (appState.result && appState.baseSoc) {
    appState.result.soc = applyScenarioModifiers(appState.baseSoc, appState.rainfall, appState.tempShift);
    appState.result.cv = computeCV(appState.rainfall, appState.tempShift);
    renderResults();
    renderDrivers();
  }
}

function setTab(tab) {
  appState.tab = tab;
  els.tabResults.className = `flex-1 py-2 text-xs font-semibold transition-colors capitalize ${tab === 'results' ? "bg-slate-800 text-emerald-400" : "text-slate-500 hover:text-slate-300"}`;
  els.tabDrivers.className = `flex-1 py-2 text-xs font-semibold transition-colors capitalize ${tab === 'drivers' ? "bg-slate-800 text-emerald-400" : "text-slate-500 hover:text-slate-300"}`;
  
  if (tab === 'results') {
    els.viewResults.classList.remove('hidden');
    els.viewDrivers.classList.add('hidden');
  } else {
    els.viewResults.classList.add('hidden');
    els.viewDrivers.classList.remove('hidden');
    renderDrivers();
  }
}

// THIS IS THE MAIN CHANGE: Communicating with FastAPI
async function analyze() {
  if (!appState.lat || !appState.lng) return;
  appState.analyzing = true;
  updateUI();
  
  const steps = ["Locating coordinates", "Extracting spatial features", "Running AutoGluon ensemble", "Calibrating predictions"];
  document.getElementById('loading-steps').innerHTML = steps.map(s => `
    <div class="flex items-center gap-2 text-xs text-slate-500">
      <i data-lucide="check-circle" class="w-3 h-3 text-emerald-500/60"></i>${s}
    </div>
  `).join('');
  lucide.createIcons();
  
  try {
    // Call the Python FastAPI Backend
    const response = await fetch("http://3.141.100.192/api/predict", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        latitude: parseFloat(appState.lat),
        longitude: parseFloat(appState.lng)
      })
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    
    // Store the actual predicted stock
    appState.baseSoc = data.actual_stock;

    // Build the result object (Applying sliders if they are already moved)
    appState.result = {
      soc: applyScenarioModifiers(appState.baseSoc, appState.rainfall, appState.tempShift),
      cv: computeCV(appState.rainfall, appState.tempShift),
      method_used: data.method_used,
      features: data.features_used
    };

    setTab('results');
    els.liveRecalc.classList.remove('hidden');

  } catch (error) {
    console.error("Prediction Error:", error);
    alert("Could not connect to the Prediction API. Make sure your FastAPI server is running on port 8000.");
    appState.result = null;
  } finally {
    appState.analyzing = false;
    updateUI();
  }
}

function updateUI() {
  const ready = appState.lat && appState.lng && !appState.analyzing;
  els.btnAnalyze.disabled = !ready;
  
  if (appState.analyzing) {
    els.btnAnalyzeContent.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Running AutoML Pipeline...`;
    els.resultsEmpty.classList.add('hidden');
    els.resultsData.classList.add('hidden');
    els.resultsLoading.classList.remove('hidden');
  } else {
    els.btnAnalyzeContent.innerHTML = `<i data-lucide="flask-conical" class="w-4 h-4"></i> Analyze Soil Carbon <i data-lucide="chevron-right" class="w-4 h-4"></i>`;
    els.resultsLoading.classList.add('hidden');
    
    if (appState.result) {
      els.resultsEmpty.classList.add('hidden');
      els.resultsData.classList.remove('hidden');
      renderResults();
    } else {
      els.resultsEmpty.classList.remove('hidden');
      els.resultsData.classList.add('hidden');
    }
  }
  lucide.createIcons();
}

function renderResults() {
  if (!appState.result) return;
  
  // Gauge
  const max = 80;
  const val = appState.result.soc;
  const pct = Math.min(val / max, 1);
  const angle = -135 + pct * 270;
  
  const toRad = (d) => (d * Math.PI) / 180;
  const r = 80;
  const cx = 100, cy = 100;
  const s = toRad(-135 - 90);
  const e = toRad(angle - 90);
  
  const x1 = cx + r * Math.cos(s);
  const y1 = cy + r * Math.sin(s);
  const x2 = cx + r * Math.cos(e);
  const y2 = cy + r * Math.sin(e);
  const large = angle - (-135) > 180 ? 1 : 0;
  
  els.gaugePath.setAttribute('d', `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`);
  
  const needleX = cx + (r - 20) * Math.cos(toRad(angle - 90));
  const needleY = cy + (r - 20) * Math.sin(toRad(angle - 90));
  els.gaugeLine.setAttribute('x2', needleX);
  els.gaugeLine.setAttribute('y2', needleY);
  els.gaugeText.textContent = val.toFixed(1);

  // CV Meter
  const cv = appState.result.cv;
  const rel = Math.max(0, Math.min(100, 100 - cv));
  const color = rel > 60 ? "#10b981" : rel > 40 ? "#f59e0b" : "#ef4444";
  els.cvLabel.textContent = rel > 60 ? "High Reliability" : rel > 40 ? "Moderate" : "Low Reliability";
  els.cvLabel.style.color = color;
  els.cvBar.style.width = `${rel}%`;
  els.cvBar.style.background = `linear-gradient(90deg, ${color}80, ${color})`;
  els.cvVal1.textContent = `CV: ${cv.toFixed(1)}%`;
  els.cvVal2.textContent = `${rel.toFixed(0)}%`;
  els.cvVal2.style.color = color;

  // Stats
  const cr = (val * 245).toFixed(0); // Arbitrary calculation for mock carbon credits value
  const sr = (val * 0.022).toFixed(2);
  const ci = (val * 0.11).toFixed(1);
  const sclass = val > 40 ? "High" : val > 25 ? "Medium" : "Low";
  const scolor = val > 40 ? "text-emerald-400" : "text-amber-400";
  
  els.statsGrid.innerHTML = `
    <div class="bg-slate-800/40 border border-slate-700/30 rounded-xl p-3">
      <p class="text-xs text-slate-500 mb-1">Carbon Credits</p>
      <p class="text-base font-bold text-emerald-400">₹${cr}</p>
      <p class="text-xs text-slate-600">per hectare/yr</p>
    </div>
    <div class="bg-slate-800/40 border border-slate-700/30 rounded-xl p-3">
      <p class="text-xs text-slate-500 mb-1">Sequestration Rate</p>
      <p class="text-base font-bold text-blue-400">${sr} t</p>
      <p class="text-xs text-slate-600">C/ha/year</p>
    </div>
    <div class="bg-slate-800/40 border border-slate-700/30 rounded-xl p-3">
      <p class="text-xs text-slate-500 mb-1">Confidence Interval</p>
      <p class="text-base font-bold text-purple-400">±${ci}</p>
      <p class="text-xs text-slate-600">t C/ha (95%)</p>
    </div>
    <div class="bg-slate-800/40 border border-slate-700/30 rounded-xl p-3">
      <p class="text-xs text-slate-500 mb-1">SOC Class</p>
      <p class="text-base font-bold ${scolor}">${sclass}</p>
      <p class="text-xs text-slate-600">${appState.result.method_used === "KNN Estimation" ? "KNN Estimated" : "Exact Dataset Match"}</p>
    </div>
  `;
}

function renderDrivers() {
  const drivers = appState.result ? BASE_DRIVERS.map((d, i) => ({
    ...d,
    impact: +(d.impact * (1 + (i === 0 ? appState.rainfall * 0.005 : i === 2 ? -appState.tempShift * 0.01 : 0))).toFixed(1)
  })) : BASE_DRIVERS;

  els.driversEmpty.style.display = appState.result ? 'none' : 'block';

  els.driversChart.innerHTML = drivers.map(d => `
    <div class="flex flex-col gap-1 w-full relative">
      <span class="text-[10px] text-slate-400 absolute -left-20 w-16 text-right top-1/2 -translate-y-1/2">${d.name}</span>
      <div class="h-6 rounded-r flex items-center transition-all duration-500" style="width: ${d.impact}%; background-color: ${d.color};"></div>
    </div>
  `).join('');

  els.driversLegend.innerHTML = drivers.map(d => `
    <div class="flex items-center justify-between text-xs">
      <span class="flex items-center gap-2">
        <span class="w-2 h-2 rounded-full" style="background: ${d.color}"></span>
        <span class="text-slate-400">${d.name}</span>
      </span>
      <span class="text-slate-300 font-mono">${d.impact.toFixed(1)}% contribution</span>
    </div>
  `).join('');
}

// Add the event listener in your init() function:
// document.getElementById('btn-download-pdf').addEventListener('click', generatePDF);

function generatePDF() {
  if (!appState.result) return;

  // 1. Populate the hidden template with current appState data
  document.getElementById('pdf-date').textContent = new Date().toLocaleDateString();
  document.getElementById('pdf-coords').textContent = `${appState.lat}°N, ${appState.lng}°E`;
  document.getElementById('pdf-method').textContent = appState.result.method_used;
  document.getElementById('pdf-soc').textContent = appState.result.soc;
  document.getElementById('pdf-cv').textContent = appState.result.cv.toFixed(1);
  
  // Calculate the mock credits to match the UI
  document.getElementById('pdf-credits').textContent = `₹${(appState.result.soc * 245).toFixed(0)}`;

  // Grab the last thing the AI said (if any) to put in the report
  const lastAiMessage = appState.chatMessages.slice().reverse().find(m => m.role === 'assistant');
  document.getElementById('pdf-ai-summary').textContent = lastAiMessage 
    ? lastAiMessage.content 
    : "No AI analysis generated for this session.";

  // 2. Unhide the container temporarily
  const element = document.getElementById('pdf-report-container');
  element.classList.remove('hidden');

  // 3. Configure and generate the PDF
  const opt = {
    margin:       0.5,
    filename:     `AgriCarbon_Report_${appState.lat}_${appState.lng}.pdf`,
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2 }, // Scale 2 makes the text sharp
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
  };

  html2pdf().set(opt).from(element).save().then(() => {
    // 4. Hide it again once the download starts
    element.classList.add('hidden');
  });
}

function renderChat() {
  els.chatMessages.innerHTML = appState.chatMessages.map(m => `
    <div class="flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}">
      <div class="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${m.role === 'assistant' ? 'bg-emerald-500/20 border border-emerald-500/40' : 'bg-blue-500/20 border border-blue-500/40'}">
        <i data-lucide="${m.role === 'assistant' ? 'bot' : 'user'}" class="w-3.5 h-3.5 ${m.role === 'assistant' ? 'text-emerald-400' : 'text-blue-400'}"></i>
      </div>
      <div class="rounded-xl px-3 py-2 text-xs leading-relaxed max-w-xs ${m.role === 'assistant' ? 'bg-slate-800/80 text-slate-300 border border-slate-700/50' : 'bg-blue-600/20 text-blue-200 border border-blue-500/30'}">
        ${m.content}
      </div>
    </div>
  `).join('');

  if (appState.chatLoading) {
    els.chatMessages.innerHTML += `
      <div class="flex gap-2">
        <div class="w-7 h-7 rounded-full flex items-center justify-center bg-emerald-500/20 border border-emerald-500/40">
          <i data-lucide="bot" class="w-3.5 h-3.5 text-emerald-400"></i>
        </div>
        <div class="rounded-xl px-3 py-2 bg-slate-800/80 border border-slate-700/50">
          <div class="flex gap-1">
            <div class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style="animation-delay: 0s"></div>
            <div class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style="animation-delay: 0.15s"></div>
            <div class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style="animation-delay: 0.3s"></div>
          </div>
        </div>
      </div>
    `;
  }
  lucide.createIcons();
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

async function sendChatMessage() {
  const text = els.chatInput.value.trim();
  if (!text || appState.chatLoading) return;
  
  // 1. Add user message to UI
  appState.chatMessages.push({ role: 'user', content: text });
  els.chatInput.value = '';
  appState.chatLoading = true;
  els.btnSendChat.disabled = true;
  renderChat();

  try {
    // 2. Call your secure FastAPI backend
    const resp = await fetch("http://3.141.100.192/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: appState.chatMessages,
        context: {
          lat: appState.lat || null,
          lng: appState.lng || null,
          soc: appState.result ? appState.result.soc : null
        }
      }),
    });
    
    if (!resp.ok) throw new Error('Backend API Error');
    
    // 3. Receive and display the AI's response
    const data = await resp.json();
    appState.chatMessages.push({ role: 'assistant', content: data.reply });
    
  } catch (err) {
    console.error(err);
    appState.chatMessages.push({ role: 'assistant', content: "⚠️ Connection error. Make sure your FastAPI backend is running." });
  } finally {
    // 4. Reset loading states
    appState.chatLoading = false;
    els.btnSendChat.disabled = false;
    renderChat();
  }
}

// Boot up
document.addEventListener('DOMContentLoaded', init);