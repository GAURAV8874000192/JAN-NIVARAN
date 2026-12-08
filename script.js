// --- 1. DATA & STATE STORE ---
    let currentLang = 'hi';
    let currentStep = 1;
    let selectedAuthority = 'PMO';
    let lastCreatedId = '';
    let activeTrackedId = '';
    let selectedRating = 5;

    const AUTHORITY_META = {
      PMO: {
        title: 'प्रधानमंत्री कार्यालय (PMO India - PMOPG)',
        badge: 'PMO INDIA DIRECT',
        officer: 'संयुक्त सचिव (लोक शिकायत प्रकोष्ठ), PMO, नई दिल्ली',
        role: 'Prime Minister’s Office • South Block, New Delhi'
      },
      PRESIDENT: {
        title: 'राष्ट्रपति सचिवालय (President’s Secretariat)',
        badge: 'RASHTRAPATI BHAVAN',
        officer: 'निदेशक (याचिका एवं लोक शिकायत), राष्ट्रपति भवन',
        role: 'President’s Secretariat • New Delhi'
      },
      CMO: {
        title: 'मुख्यमंत्री कार्यालय (CMO / Jansunwai Cell)',
        badge: 'CMO DIRECT ESCALATION',
        officer: 'विशेष सचिव, मुख्यमंत्री कार्यालय (CMO Grievance Cell)',
        role: 'Chief Minister Secretariat • State Capital'
      },
      DM: {
        title: 'जिलाधिकारी / कलेक्टर (District Magistrate)',
        badge: 'DM / COLLECTORATE',
        officer: 'जिलाधिकारी एवं अपर जिलाधिकारी (प्रशासन)',
        role: 'District Collectorate & Municipal Nodal Desk'
      },
      MINISTRY: {
        title: 'केंद्रीय मंत्रालय (Central Ministries - CPGRAMS)',
        badge: 'CENTRAL MINISTRY',
        officer: 'केंद्रीय नोडल अधिकारी (DARPG / संबंधित मंत्रालय)',
        role: 'Government of India • Central Secretariat'
      },
      VIGILANCE: {
        title: 'केंद्रीय सतर्कता आयोग / लोकपाल (Anti-Corruption)',
        badge: 'CONFIDENTIAL VIGILANCE',
        officer: 'मुख्य सतर्कता आयुक्त जांच प्रकोष्ठ (CVC / Lokpal)',
        role: 'Anti-Corruption & Vigilance Directorate'
      }
    };

    const PINCODE_CACHE = new Map();
    let selectedPincodeOffices = [];
    let pincodeLookupController = null;

    let grievancesDB = [
      {
        id: 'JN-PMO-2026-90412',
        authority: 'PMO',
        citizen: 'डॉ. अरविंद मिश्रा',
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        pincode: '226001',
        department: 'Prime Minister Office (PMOPG) - National Public Grievance',
        subject: 'पीएम आवास योजना (शहरी) की स्वीकृत किस्त 6 माह से लंबित होने के संबंध में',
        description: 'सभी दस्तावेज एवं जियो-टैगिंग पूर्ण होने के बावजूद द्वितीय किस्त जारी नहीं की जा रही है।',
        date: '01 Dec 2026, 11:20 AM',
        status: 'In Progress',
        slaHours: 42,
        reminders: 0,
        officerName: 'संयुक्त सचिव (लोक शिकायत प्रकोष्ठ), PMO, नई दिल्ली',
        officerRole: 'PMOPG Monitoring Desk • Routed to State Urban Development',
        timeline: [
          { title: 'शिकायत पंजीकृत एवं डिजिटल हस्ताक्षरित', time: '01 Dec 2026, 11:20 AM', remark: 'Citizen account login के माध्यम से दर्ज शिकायत।', done: true },
          { title: 'PMO लोक शिकायत प्रकोष्ठ द्वारा संज्ञान', time: '01 Dec 2026, 02:15 PM', remark: 'PMOPG पोर्टल पर दर्ज कर राज्य के प्रमुख सचिव को निर्देश जारी।', done: true },
          { title: 'जिला नोडल अधिकारी को जांच सौंपी गई', time: '02 Dec 2026, 10:30 AM', remark: 'परियोजना अधिकारी (DUDA) द्वारा बैंक खाता व किस्त की जांच जारी।', done: true },
          { title: 'निस्तारण रिपोर्ट एवं धनराशि हस्तांतरण', time: 'अपेक्षित: 05 Dec 2026', remark: 'अंतिम स्वीकृति रिपोर्ट अपलोड होना शेष।', done: false }
        ]
      },
      {
        id: 'JN-CMO-2026-44108',
        authority: 'CMO',
        citizen: 'सुनीता देवी',
        state: 'Bihar',
        district: 'Patna',
        pincode: '800001',
        department: 'Electricity & Power Distribution (DISCOM)',
        subject: 'ग्रामीण फीडर का जला हुआ ट्रांसफार्मर 8 दिनों से न बदले जाने की शिकायत',
        description: 'ट्रांसफार्मर जलने से पूरे मोहल्ले में अंधेरा है और पेयजल आपूर्ति बाधित है।',
        date: '28 Nov 2026, 09:45 AM',
        status: 'Resolved',
        slaHours: 0,
        reminders: 1,
        officerName: 'अधीक्षण अभियंता (विद्युत वितरण मंडल), पटना',
        officerRole: 'CMO Helpline Direct • Energy Department',
        timeline: [
          { title: 'मुख्यमंत्री कार्यालय (CMO) में शिकायत दर्ज', time: '28 Nov 2026, 09:45 AM', remark: 'Bhashini Voice AI के माध्यम से हिंदी में दर्ज।', done: true },
          { title: 'CMO से विद्युत विभाग को तत्काल आदेश', time: '28 Nov 2026, 11:00 AM', remark: '48 घंटे के भीतर ट्रांसफार्मर बदलने का निर्देश।', done: true },
          { title: 'नया 100 KVA ट्रांसफार्मर स्थापित', time: '29 Nov 2026, 05:20 PM', remark: 'अवर अभियंता द्वारा Geo-Tagged फोटो के साथ विद्युत आपूर्ति बहाल।', done: true },
          { title: 'नागरिक संतुष्टि सत्यापित एवं केस बंद', time: '30 Nov 2026, 10:00 AM', remark: 'आवेदक द्वारा 5/5 स्टार रेटिंग दी गई।', done: true }
        ]
      },
      {
        id: 'JN-DM-2026-77219',
        authority: 'DM',
        citizen: 'मोहम्मद इरफ़ान',
        state: 'Maharashtra',
        district: 'Mumbai',
        pincode: '400001',
        department: 'Municipal Corporation & District Administration',
        subject: 'मुख्य मार्ग पर सीवर ओवरफ्लो एवं स्ट्रीट लाइट खराब होने की समस्या',
        description: 'पिछले एक सप्ताह से मुख्य चौराहे पर जलभराव एवं अंधेरे के कारण दुर्घटना का खतरा बना हुआ है।',
        date: '02 Dec 2026, 04:10 PM',
        status: 'In Progress',
        slaHours: 28,
        reminders: 0,
        officerName: 'सहायक नगर आयुक्त (वार्ड-A), जिला प्रशासन',
        officerRole: 'District Collectorate & Municipal Control Room',
        timeline: [
          { title: 'जिलाधिकारी (DM) पोर्टल पर शिकायत दर्ज', time: '02 Dec 2026, 04:10 PM', remark: 'Mappls GPS लोकेशन टैग के साथ पंजीकृत।', done: true },
          { title: 'वार्ड इंजीनियर को फील्ड विजिट हेतु निर्देश', time: '02 Dec 2026, 06:00 PM', remark: 'मेंटेनेंस टीम को स्थल निरीक्षण हेतु भेजा गया।', done: true },
          { title: 'मरम्मत कार्य एवं फोटो प्रमाण अपलोड', time: 'अपेक्षित: कल शाम तक', remark: 'ड्रेनेज सफाई व LED लाइट रिपेयर प्रगति पर।', done: false }
        ]
      }
    ];

    let STATE_LEADERBOARD = [];
    let nationalDashboardTimer = null;

    // --- 2. INITIALIZATION ---
    document.addEventListener('DOMContentLoaded', () => {
      lucide.createIcons();
      renderSampleChips();
      renderTrackerDetails(activeTrackedId);
      // National dashboard loads from the live Flask/MySQL API when opened. 
    });

    // --- 3. TOAST NOTIFICATION HELPER ---
    function showToast(message, type = 'success') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      const borderCol = type === 'warning' ? 'border-amber-400' : 'border-[#10B981]';
      toast.className = `pointer-events-auto bg-[#0B192C] text-white border-l-4 ${borderCol} px-4 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm font-semibold transition-all duration-300`;
      toast.innerHTML = `
        <i data-lucide="check-circle-2" class="w-5 h-5 text-[#10B981] shrink-0"></i>
        <span>${message}</span>
      `;
      container.appendChild(toast);
      lucide.createIcons();
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => toast.remove(), 300);
      }, 4000);
    }

    // --- 4. NAVIGATION & ACCESSIBILITY ---
    function switchTab(tabName) {
      document.querySelectorAll('.tab-view').forEach(el => el.classList.add('hidden'));
      document.getElementById(`view-${tabName}`).classList.remove('hidden');

      document.querySelectorAll('.nav-btn').forEach(btn => {
        if (btn.dataset.tab === tabName) {
          btn.classList.add('bg-[#0B192C]', 'text-white');
          btn.classList.remove('text-slate-700', 'hover:bg-slate-100');
        } else {
          btn.classList.remove('bg-[#0B192C]', 'text-white');
          btn.classList.add('text-slate-700', 'hover:bg-slate-100');
        }
      });

      window.scrollTo({ top: 0, behavior: 'smooth' });
      lucide.createIcons();
      if (tabName === 'citizen' && typeof loadCitizenDashboard === 'function') loadCitizenDashboard();
      if (tabName === 'dashboard') loadNationalDashboard();
    }

    function setFontScale(scale) {
      document.documentElement.style.fontSize = `${16 * scale}px`;
      showToast(`फ़ॉन्ट साइज़ अपडेट किया गया (${Math.round(scale * 100)}%)`);
    }

    function toggleHighContrast() {
      document.body.classList.toggle('high-contrast');
      const active = document.body.classList.contains('high-contrast');
      showToast(active ? 'High Contrast मोड चालू किया गया' : 'सामान्य दृश्य मोड चालू किया गया');
    }

    function toggleLanguage() {
      currentLang = currentLang === 'hi' ? 'en' : 'hi';
      document.getElementById('langLabel').textContent = currentLang === 'hi' ? 'English' : 'हिंदी';
      const dict = {
        hi: {
          govBanner: 'भारत सरकार एवं राज्य सरकारें • एकीकृत नागरिक निवारण पोर्टल',
          brandName: 'जन निवारण',
          brandTagline: 'PMO, CMO, DM एवं केंद्रीय मंत्रालयों से सीधा संवाद',
          navHome: 'होम',
          navLodge: 'सीधी शिकायत दर्ज करें',
          navTrack: 'लाइव ट्रैकिंग',
          navDashboard: 'नेशनल डैशबोर्ड',
          navOfficer: 'अधिकारी डेस्क',
          heroBadge: 'CPGRAMS, DigiLocker, Bhashini AI & Mappls Geo-Tagging से सुसज्जित',
          heroTitle: 'सीधे प्रधानमंत्री, मुख्यमंत्री और जिलाधिकारी तक पहुँचाएं अपनी बात',
          heroSubtitle: 'बिना किसी दफ्तर के चक्कर लगाए अपनी शिकायत सीधे सर्वोच्च अधिकारी को भेजें। AI स्मार्ट रूटिंग, 72-घंटे SLA काउंटडाउन और लाइव ट्रैकिंग के साथ।',
          smartRouteBtn: 'AI से शिकायत भेजें',
          directChannelTitle: 'सीधे सर्वोच्च अधिकारी को शिकायत भेजें (Direct Authority Portal)'
        },
        en: {
          govBanner: 'Government of India & State Govts • Unified Citizen Grievance Portal',
          brandName: 'JAN NIVARAN',
          brandTagline: 'Direct Escalation to PMO, CMO, DM & Central Ministries',
          navHome: 'Home',
          navLodge: 'Lodge Grievance',
          navTrack: 'Live Tracker',
          navDashboard: 'National Dashboard',
          navOfficer: 'Officer Desk',
          heroBadge: 'Powered by CPGRAMS, DigiLocker, Bhashini AI & Mappls Geo-Tagging',
          heroTitle: 'Escalate Directly to PM, Chief Minister & District Magistrate',
          heroSubtitle: 'File your grievance directly to India’s highest authorities without visiting offices. Equipped with AI smart routing, 72-hour SLA tracking, and instant receipts.',
          smartRouteBtn: 'AI Smart Route',
          directChannelTitle: 'Direct Escalation Channels (Choose Target Authority)'
        }
      };

      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[currentLang][key]) {
          el.textContent = dict[currentLang][key];
        }
      });
      showToast(currentLang === 'hi' ? 'भाषा हिंदी में बदली गई' : 'Language switched to English');
    }

    // --- 5. AI SMART ROUTER & DIRECT AUTHORITY SELECTION ---
    function openWizardWithAuthority(authCode) {
      resetWizard();
      selectAuthorityCard(authCode);
      switchTab('lodge');
      showToast(`${AUTHORITY_META[authCode].title} के लिए सीधा फॉर्म खोला गया!`);
    }

    function quickSelectAuthority(authCode, sampleSubject, deptName) {
      resetWizard();
      selectAuthorityCard(authCode);
      document.getElementById('subjectInput').value = sampleSubject;
      const deptSel = document.getElementById('departmentSelect');
      for (let i = 0; i < deptSel.options.length; i++) {
        if (deptSel.options[i].value.includes(deptName.split(' ')[0])) {
          deptSel.selectedIndex = i;
          break;
        }
      }
      switchTab('lodge');
      showToast('AI Smart Router ने सही अधिकारी और विभाग स्वतः चुन लिया है!');
    }

    function handleSmartSearch(e) {
      e.preventDefault();
      const q = document.getElementById('smartSearchInput').value.trim();
      const lower = q.toLowerCase();
      let detectedAuth = 'DM';

      if (lower.includes('pmo') || lower.includes('प्रधानमंत्री') || lower.includes('modi') || lower.includes('योजना')) {
        detectedAuth = 'PMO';
      } else if (lower.includes('cmo') || lower.includes('मुख्यमंत्री') || lower.includes('cm')) {
        detectedAuth = 'CMO';
      } else if (lower.includes('भ्रष्टाचार') || lower.includes('रिश्वत') || lower.includes('corrupt') || lower.includes('vigilance')) {
        detectedAuth = 'VIGILANCE';
      } else if (lower.includes('rail') || lower.includes('रेल') || lower.includes('epfo') || lower.includes('bank') || lower.includes('बैंक')) {
        detectedAuth = 'MINISTRY';
      } else if (lower.includes('राष्ट्रपति') || lower.includes('president')) {
        detectedAuth = 'PRESIDENT';
      }

      resetWizard();
      selectAuthorityCard(detectedAuth);
      if (q) document.getElementById('subjectInput').value = q;
      switchTab('lodge');
      showToast(`AI ने आपकी समस्या का विश्लेषण कर "${AUTHORITY_META[detectedAuth].badge}" चैनल चुना है!`);
    }

    // --- 6. MULTI-STEP WIZARD CONTROLS ---
    function selectAuthorityCard(authCode) {
      selectedAuthority = authCode;
      document.querySelectorAll('#authorityRadioGrid label').forEach(card => {
        const radio = card.querySelector('input[type="radio"]');
        if (card.dataset.auth === authCode) {
          radio.checked = true;
          card.classList.add('border-[#F97316]', 'bg-orange-50/50');
          card.classList.remove('border-slate-200');
        } else {
          radio.checked = false;
          card.classList.remove('border-[#F97316]', 'bg-orange-50/50');
          card.classList.add('border-slate-200');
        }
      });
    }

    function goToStep(stepNum) {
      if (stepNum >= 3 && !currentCitizenUser) {
        showToast('आगे बढ़ने से पहले Citizen Login आवश्यक है।', 'warning');
        stepNum = 2;
        if (typeof openAuthModal === 'function') openAuthModal('login');
      }
      currentStep = stepNum;
      if (stepNum === 2 && typeof refreshLodgeCitizenSession === 'function') refreshLodgeCitizenSession();
      [1, 2, 3, 4].forEach(n => {
        document.getElementById(`wizardStep${n}`).classList.add('hidden');
        const ind = document.getElementById(`stepIndicator${n}`);
        const circle = ind.querySelector('span');
        if (n <= stepNum) {
          ind.classList.remove('text-slate-400');
          ind.classList.add('text-amber-400');
          circle.classList.remove('bg-slate-700', 'text-slate-300');
          circle.classList.add(n < stepNum ? 'bg-[#059669]' : 'bg-[#F97316]', 'text-white');
        } else {
          ind.classList.add('text-slate-400');
          ind.classList.remove('text-amber-400');
          circle.classList.add('bg-slate-700', 'text-slate-300');
          circle.classList.remove('bg-[#059669]', 'bg-[#F97316]', 'text-white');
        }
      });
      document.getElementById(`wizardStep${stepNum}`).classList.remove('hidden');
      document.getElementById('wizardProgressBar').style.width = `${stepNum * 25}%`;
      lucide.createIcons();
    }

    function verifyViaDigiLocker() {
      // DigiLocker SSO is not connected. Use the real JAN NIVARAN citizen account session.
      if (currentCitizenUser) {
        showToast('Citizen account login active hai. DigiLocker integration abhi configured nahi hai.');
        refreshLodgeCitizenSession();
      } else {
        showToast('Citizen account se login karein. DigiLocker integration abhi configured nahi hai.', 'warning');
        openAuthModal('login');
      }
    }

    function sendDemoOTP() {
      showToast('Complaint OTP band hai. KYC ke liye Citizen Login ka upyog karein.', 'warning');
      openAuthModal('login');
    }

    function confirmOTP() {
      showToast('Complaint OTP band hai. KYC ke liye Citizen Login ka upyog karein.', 'warning');
      openAuthModal('login');
    }

    function refreshLodgeCitizenSession() {
      const box = document.getElementById('lodgeCitizenSession');
      if (!box) return;
      if (currentCitizenUser) {
        box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3">
          <div><p class="text-xs font-extrabold uppercase tracking-wide text-emerald-700">Citizen Login Active</p>
          <p class="font-extrabold text-slate-900 mt-1">${escapeCitizenHtml(currentCitizenUser.full_name || 'Citizen')}</p>
          <p class="text-sm text-slate-600">${escapeCitizenHtml(currentCitizenUser.mobile || '')}</p></div>
          <span class="rounded-full bg-emerald-100 text-emerald-800 px-3 py-1.5 text-xs font-extrabold">Logged in ✓</span>
        </div>`;
      } else {
        box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3">
          <div><p class="font-extrabold text-amber-800">Citizen Login आवश्यक है</p>
          <p class="text-sm text-slate-600 mt-1">Login या Register करने के बाद यहाँ आपकी स्थिति अपने-आप अपडेट होगी।</p></div>
          <span class="rounded-full bg-amber-100 text-amber-800 px-3 py-1.5 text-xs font-extrabold">Not logged in</span>
        </div>`;
      }
    }

    function setQuickPin(pin) {
      const input = document.getElementById('pincodeInput');
      input.value = pin;
      lookupPincode(pin);
    }

    function normalizePostalState(state) {
      const s = String(state || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const aliases = {
        'delhi':'Delhi (NCT)', 'nct of delhi':'Delhi (NCT)', 'orissa':'Odisha',
        'pondicherry':'Puducherry', 'jammu & kashmir':'Jammu and Kashmir',
        'dadra and nagar haveli':'Dadra and Nagar Haveli and Daman and Diu',
        'daman and diu':'Dadra and Nagar Haveli and Daman and Diu',
        'andaman & nicobar islands':'Andaman and Nicobar Islands'
      };
      if (aliases[s]) return aliases[s];
      const match = [...document.getElementById('stateSelect').options].find(o => o.value.toLowerCase() === s);
      return match ? match.value : '';
    }

    async function lookupPincode(rawPin) {
      const pin = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
      const banner = document.getElementById('pincodeGeoBanner');
      const message = document.getElementById('pincodeGeoText');
      const pickerWrap = document.getElementById('postOfficePickerWrap');
      const picker = document.getElementById('postOfficeSelect');

      if (pin.length !== 6) {
        banner.classList.add('hidden');
        pickerWrap.classList.add('hidden');
        selectedPincodeOffices = [];
        return;
      }

      message.textContent = 'PIN code ki postal directory se jaanch ho rahi hai...';
      banner.classList.remove('hidden');
      pickerWrap.classList.add('hidden');

      try {
        let offices = PINCODE_CACHE.get(pin);
        if (!offices) {
          if (pincodeLookupController) pincodeLookupController.abort();
          pincodeLookupController = new AbortController();
          const response = await fetch(`${JAN_API}/api/location/pincode/${pin}`, {
            method: 'GET', credentials: 'include', cache: 'no-store',
            signal: pincodeLookupController.signal
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.success || !Array.isArray(result.post_offices) || !result.post_offices.length) {
            throw new Error(result.message || 'यह PIN code postal directory में नहीं मिला।');
          }
          offices = result.post_offices;
          PINCODE_CACHE.set(pin, offices);
        }

        if (document.getElementById('pincodeInput').value.replace(/\D/g, '').slice(0,6) !== pin) return;
        selectedPincodeOffices = offices;
        picker.innerHTML = offices.map((office, index) =>
          `<option value="${index}">${escapeCitizenHtml(office.name)} — ${escapeCitizenHtml(office.branch_type || 'Post Office')}</option>`
        ).join('');
        pickerWrap.classList.toggle('hidden', offices.length <= 1);
        applyPincodeOffice(offices[0], pin);
        if (offices.length > 1) {
          message.textContent = `${offices.length} पोस्ट ऑफिस मिले। सही क्षेत्र चुनें; जिला और राज्य उसी के अनुसार भरेंगे।`;
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        banner.classList.remove('hidden');
        message.textContent = error.message || 'PIN code lookup अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर प्रयास करें।';
        message.classList.remove('text-emerald-900');
        message.classList.add('text-red-700');
        pickerWrap.classList.add('hidden');
      }
    }

    function selectPincodePostOffice(index) {
      const office = selectedPincodeOffices[Number(index)];
      if (office) applyPincodeOffice(office, document.getElementById('pincodeInput').value.trim());
    }

    function fillAddressDatalist(id, values) {
      const list = document.getElementById(id);
      if (!list) return;
      const unique = [...new Set((values || []).map(v => String(v || '').trim()).filter(Boolean))];
      list.innerHTML = unique.map(v => `<option value="${escapeCitizenHtml(v)}"></option>`).join('');
    }

    function onManualStateChange() {
      // State selection is the first manual step. Dependent fields are intentionally editable.
      ['districtInput','tehsilInput','postOfficeInput','villageInput'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      ['districtOptions','tehsilOptions','postOfficeOptions','villageOptions'].forEach(id => fillAddressDatalist(id, []));
      document.getElementById('pincodeGeoBanner')?.classList.add('hidden');
    }

    function applyPincodeOffice(office, pin) {
      const state = normalizePostalState(office.state);
      if (state) document.getElementById('stateSelect').value = state;
      document.getElementById('districtInput').value = office.district || '';
      document.getElementById('postOfficeInput').value = office.name || '';
      // India Post responses can expose Taluk/Block/Village depending on the record.
      const taluk = office.taluk || office.sub_district || office.block || '';
      const village = office.village || office.locality || '';
      if (taluk) document.getElementById('tehsilInput').value = taluk;
      if (village) document.getElementById('villageInput').value = village;
      fillAddressDatalist('districtOptions', selectedPincodeOffices.map(x => x.district));
      fillAddressDatalist('tehsilOptions', selectedPincodeOffices.map(x => x.taluk || x.sub_district || x.block));
      fillAddressDatalist('postOfficeOptions', selectedPincodeOffices.map(x => x.name));
      fillAddressDatalist('villageOptions', selectedPincodeOffices.map(x => x.village || x.locality));
      const message = document.getElementById('pincodeGeoText');
      message.textContent = `India Post record: ${office.name}, ${office.district}, ${office.state} — PIN ${pin}. उपलब्ध रिकॉर्ड के अनुसार जानकारी भरी गई है; PIN से मकान/सटीक गाँव की पुष्टि नहीं होती।`;
      message.classList.remove('text-red-700');
      message.classList.add('text-emerald-900');
      document.getElementById('pincodeGeoBanner').classList.remove('hidden');
    }

    function fetchLiveGPS() {
      const banner = document.getElementById('pincodeGeoBanner');
      const message = document.getElementById('pincodeGeoText');
      if (!navigator.geolocation) {
        showToast('Is browser mein GPS location supported nahi hai.', 'warning');
        return;
      }
      message.textContent = 'Aapki permission ka intezar hai...';
      banner.classList.remove('hidden');
      navigator.geolocation.getCurrentPosition(
        position => {
          const lat = position.coords.latitude.toFixed(6);
          const lon = position.coords.longitude.toFixed(6);
          message.textContent = `Device GPS coordinates: ${lat}, ${lon} (accuracy approx. ${Math.round(position.coords.accuracy)} m). PIN code se alag; address fields ko postal lookup se verify karein.`;
          showToast('Device GPS location permission ke saath mil gayi.');
        },
        error => {
          message.textContent = error.code === 1 ? 'Location permission deny hui. Browser address bar se location allow karein.' : 'GPS location abhi nahi mil saki. PIN code se postal area lookup karein.';
          showToast('GPS location nahi mil saki.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    }

    function triggerBhashiniVoice() {
      const btn = document.getElementById('voiceBtn');
      btn.innerHTML = `<i data-lucide="mic" class="w-3.5 h-3.5 animate-ping"></i> <span>सुन रहा है (Bhashini AI)...</span>`;
      lucide.createIcons();

      setTimeout(() => {
        const sampleVoice = 'महोदय, हमारे क्षेत्र में पिछले कई दिनों से जनहित से जुड़ी यह गंभीर समस्या बनी हुई है। स्थानीय स्तर पर कई बार अवगत कराने के बावजूद कोई ठोस कार्रवाई नहीं हुई है। अतः आपसे विनम्र निवेदन है कि तत्काल हस्तक्षेप कर समाधान कराने की कृपा करें।';
        const desc = document.getElementById('descriptionInput');
        desc.value = desc.value ? desc.value + '\n' + sampleVoice : sampleVoice;
        btn.innerHTML = `<i data-lucide="mic" class="w-3.5 h-3.5 text-amber-300"></i> <span>बोलकर लिखें (Bhashini AI)</span>`;
        lucide.createIcons();
        showToast('Bhashini Voice AI ने आपकी आवाज़ को हिंदी में टाइप कर दिया है!');
      }, 1500);
    }

    function enhanceDraftWithAI() {
      const subject = document.getElementById('subjectInput').value || 'जनहित समस्या के त्वरित निस्तारण हेतु प्रार्थना पत्र';
      const rawDesc = document.getElementById('descriptionInput').value || 'समस्या का शीघ्र समाधान किया जाए।';
      const authTitle = AUTHORITY_META[selectedAuthority].title;
      const state = document.getElementById('stateSelect').value;
      const district = document.getElementById('districtInput').value;

      const formalLetter = `सेवा में,\nमाननीय ${authTitle},\n\nविषय: ${subject}\n\nमहोदय,\nसविनय निवेदन है कि मैं ${district} (${state}) का निवासी हूँ। मैं आपका ध्यान निम्न गंभीर समस्या की ओर आकृष्ट करना चाहता हूँ:\n\n"${rawDesc}"\n\nइस समस्या के कारण आम नागरिकों को अत्यधिक कठिनाई का सामना करना पड़ रहा है। अतः आपसे विनम्र अनुरोध है कि संबंधित विभाग को निर्धारित समय-सीमा (SLA) के भीतर त्वरित एवं पारदर्शी कार्रवाई करने हेतु निर्देशित करने की कृपा करें।\n\nसधन्यवाद,\nभवदीय (सत्यापित नागरिक - जन निवारण पोर्टल)`;

      document.getElementById('descriptionInput').value = formalLetter;
      showToast('AI Draft Enhancer ने आपकी शिकायत को आधिकारिक सरकारी पत्र में बदल दिया है!');
    }

    function handleFileSelect(input) {
      const files = Array.from(input.files || []);
      const display = document.getElementById('fileNameDisplay');
      const allowed = /\.(pdf|jpe?g|png|docx|xlsx)$/i;
      if (files.length > 5) { input.value = ''; display.textContent = 'एक बार में अधिकतम 5 फाइलें चुनें।'; showToast('अधिकतम 5 फाइलें अपलोड कर सकते हैं।', 'warning'); return; }
      const invalid = files.find(file => !allowed.test(file.name) || file.size > 10 * 1024 * 1024);
      if (invalid) { input.value = ''; display.textContent = 'अमान्य फाइल। PDF/JPG/PNG/DOCX/XLSX और 10 MB सीमा लागू है।'; showToast(`फाइल स्वीकार नहीं हुई: ${invalid.name}`, 'warning'); return; }
      display.textContent = files.length ? `${files.length} दस्तावेज़ चुने: ${files.map(f => f.name).join(', ')}` : 'समर्थन में दस्तावेज़ संलग्न करें (वैकल्पिक)';
    }

    let complaintDepartmentOptions = [];
    async function loadComplaintDepartments() {
      const select = document.getElementById('departmentSelect');
      if (!select) return;
      try {
        const result = await janApiRequest('/api/departments');
        complaintDepartmentOptions = result.departments || [];
        renderComplaintDepartments(complaintDepartmentOptions);
        const message = document.getElementById('departmentLoadMessage');
        if (message) message.textContent = `${complaintDepartmentOptions.length} सक्रिय मंत्रालय/विभाग/सरकारी कार्यालय उपलब्ध हैं। सूची सरकारी निर्देशिका-आधारित catalogue से लोड होती है।`;
      } catch (error) {
        select.innerHTML = '<option value="">विभाग सूची लोड नहीं हुई — Refresh करके पुनः प्रयास करें</option>';
        showToast(error.message || 'विभाग सूची लोड नहीं हो सकी।', 'warning');
      }
    }

    function renderComplaintDepartments(items) {
      const select = document.getElementById('departmentSelect');
      if (!select) return;
      const groups = new Map();
      items.forEach(item => {
        const parts = String(item.name).split(' | ');
        const group = parts.length > 1 ? parts[0] : 'अन्य / मौजूदा विभाग';
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(item);
      });
      const current = select.value;
      select.innerHTML = '<option value="">संबंधित मंत्रालय / विभाग चुनें</option>' + Array.from(groups.entries()).map(([group, rows]) =>
        `<optgroup label="${escapeOfficerHtml(group)}">${rows.map(item => {
          const label = item.name.split(' | ').slice(1).join(' | ') || item.name;
          return `<option value="${Number(item.id)}">${escapeOfficerHtml(label)}</option>`;
        }).join('')}</optgroup>`).join('');
      if (current && items.some(item => String(item.id) === current)) select.value = current;
    }

    function filterComplaintDepartments(query) {
      const q = String(query || '').trim().toLowerCase();
      const filtered = !q ? complaintDepartmentOptions : complaintDepartmentOptions.filter(item => String(item.name).toLowerCase().includes(q));
      renderComplaintDepartments(filtered);
    }

    async function submitGrievanceForm(e) {
      e.preventDefault();

      if (!currentCitizenUser) {
        showToast('शिकायत दर्ज करने से पहले Citizen Login आवश्यक है।', 'warning');
        openAuthModal('login');
        return;
      }

      const departmentId = Number(document.getElementById('departmentSelect').value);
      const subject = document.getElementById('subjectInput').value.trim();
      const baseDescription = document.getElementById('descriptionInput').value.trim();
      const addressParts = [
        ['राज्य', document.getElementById('stateSelect').value],
        ['जिला', document.getElementById('districtInput').value],
        ['तहसील', document.getElementById('tehsilInput')?.value],
        ['पोस्ट ऑफिस', document.getElementById('postOfficeInput')?.value],
        ['गाँव/शहर/वार्ड', document.getElementById('villageInput')?.value],
        ['मोहल्ला/सड़क/मकान', document.getElementById('wardInput')?.value],
        ['PIN Code', document.getElementById('pincodeInput').value]
      ].filter(([, value]) => String(value || '').trim()).map(([label, value]) => `${label}: ${String(value).trim()}`);
      const description = baseDescription + (addressParts.length ? `\n\n[शिकायतकर्ता का पता]\n${addressParts.join('\n')}` : '');
      const state = document.getElementById('stateSelect').value.trim();
      const district = document.getElementById('districtInput').value.trim();
      const submitButton = document.querySelector('#wizardStep4 button[type="submit"]');

      if (!departmentId || !subject || !description) {
        showToast('विभाग, विषय और शिकायत का पूरा विवरण भरना अनिवार्य है।', 'warning');
        return;
      }

      submitButton.disabled = true;
      const originalButtonText = submitButton.innerHTML;
      submitButton.innerHTML = '<span>Database में शिकायत दर्ज हो रही है...</span>';

      try {
        const formData = new FormData();
        formData.append('department_id', String(departmentId));
        formData.append('subject', subject);
        formData.append('description', description);
        formData.append('state', state);
        formData.append('district', district);
        Array.from(document.getElementById('complaintFilesInput')?.files || []).forEach(file => formData.append('documents', file));
        const result = await janApiUploadRequest('/api/complaints', formData);

        const complaint = result.complaint;
        lastCreatedId = complaint.complaint_number;
        activeTrackedId = lastCreatedId;

        document.getElementById('receiptGrievanceId').textContent = complaint.complaint_number;
        document.getElementById('receiptAuthority').textContent = complaint.department || 'JAN NIVARAN Department Queue';
        document.getElementById('receiptCitizen').textContent = currentCitizenUser.full_name || 'Registered Citizen';
        document.getElementById('receiptLocation').textContent = [state, district, document.getElementById('tehsilInput')?.value, document.getElementById('postOfficeInput')?.value, document.getElementById('villageInput')?.value, document.getElementById('pincodeInput').value.trim()].filter(Boolean).join(' • ');
        document.getElementById('receiptSla').textContent = document.getElementById('urgencyLevel').selectedOptions[0]?.textContent || 'Priority selected';
        document.getElementById('receiptSubject').textContent = complaint.subject;

        document.getElementById('wizardContainer').classList.add('hidden');
        document.getElementById('receiptContainer').classList.remove('hidden');
        document.getElementById('receiptContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });

        showToast(`शिकायत JAN NIVARAN Database में दर्ज हो गई। Complaint ID: ${complaint.complaint_number}`);
        if (typeof loadCitizenDashboard === 'function') await loadCitizenDashboard();
      } catch (error) {
        if ((error.message || '').toLowerCase().includes('login')) {
          showToast('आपका Citizen Login session समाप्त हो गया है। दोबारा Login करें।', 'warning');
          openAuthModal('login');
        } else {
          showToast(error.message || 'शिकायत दर्ज नहीं हो सकी।', 'warning');
        }
      } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonText;
      }
    }

    function resetWizard() {
      document.getElementById('receiptContainer').classList.add('hidden');
      document.getElementById('wizardContainer').classList.remove('hidden');
      document.getElementById('wizardStep4').reset();
      const fileLabel = document.getElementById('fileNameDisplay'); if (fileLabel) fileLabel.textContent = 'समर्थन में दस्तावेज़ संलग्न करें (वैकल्पिक)';
      const deptSearch = document.getElementById('departmentSearchInput'); if (deptSearch) deptSearch.value = '';
      if (typeof loadComplaintDepartments === 'function') loadComplaintDepartments();
      goToStep(1);
    }

    async function trackNewlyCreated() {
      if (!lastCreatedId) return;
      document.getElementById('trackInputBox').value = lastCreatedId;
      switchTab('track');
      await searchGrievanceById();
    }

    // --- 7. LIVE TRACKER & ESCALATION ENGINE ---
    function renderSampleChips() {
      const container = document.getElementById('sampleChipsContainer');
      if (container) container.innerHTML = '<span class="text-xs text-slate-500">अपनी वास्तविक Complaint ID दर्ज करें। शिकायत की स्थिति देखने के लिए Citizen Login आवश्यक है।</span>';
    }

    async function searchGrievanceById() {
      const val = document.getElementById('trackInputBox').value.trim().toUpperCase();
      if (!val) { showToast('कृपया शिकायत संख्या दर्ज करें।', 'warning'); return; }
      try {
        const result = await janApiRequest(`/api/complaints/track/${encodeURIComponent(val)}`);
        renderDatabaseTracker(result.complaint);
        showToast(`${val} की database से शिकायत स्थिति लोड हो गई।`);
      } catch (error) {
        const demo = grievancesDB.find(g => g.id.toUpperCase() === val);
        if (demo && (error.message || '').toLowerCase().includes('not found')) {
          renderTrackerDetails(demo.id);
          showToast('यह sample/demo record है; वास्तविक शिकायत के लिए login करके अपना Complaint ID खोजें।', 'warning');
        } else {
          showToast(error.message || 'शिकायत लोड नहीं हो सकी। Citizen login आवश्यक हो सकता है।', 'warning');
        }
      }
    }

    function renderDatabaseTracker(complaint) {
      document.getElementById('trackInputBox').value = complaint.complaint_number;
      document.getElementById('trkIdBadge').textContent = complaint.complaint_number;
      document.getElementById('trkAuthBadge').textContent = 'JAN NIVARAN • DATABASE RECORD';
      document.getElementById('trkDateText').textContent = `पंजीकृत: ${formatJanDate(complaint.created_at)}`;
      document.getElementById('trkSubjectText').textContent = complaint.subject || 'विषय उपलब्ध नहीं';
      document.getElementById('trkMetaText').textContent = `${complaint.state || ''}${complaint.district ? ' • ' + complaint.district : ''} • विभाग: ${complaint.department || '-'}`;
      const pill = document.getElementById('trkStatusPill');
      pill.textContent = complaint.status || 'Submitted';
      pill.className = 'px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase ' + (complaint.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : complaint.status === 'Rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800');
      const assigned = complaint.assigned_officer;
      document.getElementById('trkOfficerName').textContent = assigned ? assigned.full_name : 'अभी अधिकारी आवंटित नहीं';
      document.getElementById('trkOfficerRole').textContent = assigned ? `${assigned.designation || 'अधिकारी'} • ${assigned.employee_code}` : 'शिकायत संबंधित विभाग के पास दर्ज है';
      document.getElementById('trkSlaBox').classList.add('hidden');
      document.getElementById('trkActionButtons').classList.add('hidden');
      const history = complaint.history || [];
      const timeline = document.getElementById('trkTimelineContainer');
      timeline.innerHTML = history.length ? history.map((entry, index) => `
        <div class="relative flex gap-4">
          <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 text-xs font-extrabold bg-emerald-600 text-white">${index + 1}</div>
          <div class="flex-1 border-b border-slate-100 pb-4">
            <div class="flex flex-wrap items-center gap-2"><strong class="text-sm text-slate-900">${escapeOfficerHtml(entry.new_status || 'Update')}</strong><span class="text-xs text-slate-500">${escapeOfficerHtml(formatJanDate(entry.created_at))}</span></div>
            ${entry.old_status ? `<p class="text-xs text-slate-500 mt-1">${escapeOfficerHtml(entry.old_status)} → ${escapeOfficerHtml(entry.new_status)}</p>` : ''}
            <p class="text-sm text-slate-700 mt-1 whitespace-pre-wrap">${escapeOfficerHtml(entry.remarks || 'कोई टिप्पणी नहीं')}</p>
          </div>
        </div>`).join('') : '<p class="text-sm text-slate-500">अभी कोई history उपलब्ध नहीं है।</p>';
      document.getElementById('trackerResultGrid').classList.remove('hidden');
      lucide.createIcons();
    }

    function renderTrackerDetails(id) {
      activeTrackedId = id;
      renderSampleChips();
      const item = grievancesDB.find(g => g.id === id) || grievancesDB[0];
      const meta = AUTHORITY_META[item.authority] || AUTHORITY_META.PMO;

      document.getElementById('trkIdBadge').textContent = item.id;
      document.getElementById('trkAuthBadge').textContent = meta.badge;
      document.getElementById('trkDateText').textContent = `पंजीकृत: ${item.date}`;
      document.getElementById('trkSubjectText').textContent = item.subject;
      document.getElementById('trkMetaText').textContent = `${item.state} • ${item.district} (${item.pincode}) • विभाग: ${item.department}`;

      const pill = document.getElementById('trkStatusPill');
      if (item.status === 'Resolved') {
        pill.textContent = '✓ Resolved (निस्तारित)';
        pill.className = 'px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase bg-emerald-100 text-emerald-800';
      } else {
        pill.textContent = `● ${item.status}`;
        pill.className = 'px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase bg-amber-100 text-amber-800';
      }

      document.getElementById('trkOfficerName').textContent = item.officerName;
      document.getElementById('trkOfficerRole').textContent = item.officerRole;

      const slaBox = document.getElementById('trkSlaBox');
      if (item.status === 'Resolved') {
        slaBox.className = 'bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 mb-4 text-xs font-bold text-emerald-900 flex items-center gap-2';
        document.getElementById('trkSlaText').textContent = 'निर्धारित SLA समय के भीतर सफलतापूर्वक निस्तारित!';
        document.getElementById('trkActionButtons').classList.add('hidden');
      } else {
        slaBox.className = 'bg-amber-50 border border-amber-200 rounded-xl p-3.5 mb-4 text-xs font-bold text-amber-900 flex items-center gap-2';
        document.getElementById('trkSlaText').textContent = `SLA काउंटडाउन: ${item.slaHours} घंटे शेष (इसके बाद ऑटो-एस्केलेशन)`;
        document.getElementById('trkActionButtons').classList.remove('hidden');
        document.getElementById('reminderBtnText').textContent = `अधिकारी को रिमाइंडर भेजें (${item.reminders})`;
      }

      // Render Timeline Steps
      const tlContainer = document.getElementById('trkTimelineContainer');
      tlContainer.innerHTML = item.timeline.map((step, idx) => {
        const isLast = idx === item.timeline.length - 1;
        return `
          <div class="relative flex gap-4">
            ${!isLast ? `<div class="absolute left-4 top-8 bottom-[-24px] w-0.5 ${step.done ? 'bg-[#059669]' : 'bg-slate-200'}"></div>` : ''}
            <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 text-xs font-extrabold ${
              step.done ? 'bg-[#059669] text-white shadow' : 'bg-slate-100 text-slate-400 border border-slate-300'
            }">
              ${step.done ? '✓' : idx + 1}
            </div>
            <div class="flex-1 pb-1">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <h4 class="text-sm font-extrabold ${step.done ? 'text-slate-900 hc-muted' : 'text-slate-400'}">${step.title}</h4>
                <span class="text-xs font-semibold text-slate-500">${step.time}</span>
              </div>
              <p class="text-xs mt-1 leading-relaxed ${step.done ? 'text-slate-600 hc-muted' : 'text-slate-400'}">${step.remark}</p>
            </div>
          </div>
        `;
      }).join('');

      lucide.createIcons();
    }

    function sendReminderAlert() {
      const item = grievancesDB.find(g => g.id === activeTrackedId);
      if (item) {
        item.reminders += 1;
        item.slaHours = Math.max(12, item.slaHours - 12);
        renderTrackerDetails(item.id);
        showToast(`तत्काल रिमाइंडर अलर्ट ${item.officerName} को भेज दिया गया है!`);
      }
    }

    function escalateToHigherAuthority() {
      const item = grievancesDB.find(g => g.id === activeTrackedId);
      if (!item) return;

      if (item.authority === 'PMO') {
        showToast('यह शिकायत पहले से ही सर्वोच्च स्तर (PMO India) पर दर्ज है। प्राथमिकता फ्लैग लगा दिया गया है!');
        return;
      }

      const nextLevel = item.authority === 'DM' ? 'CMO' : 'PMO';
      item.authority = nextLevel;
      item.officerName = AUTHORITY_META[nextLevel].officer;
      item.officerRole = AUTHORITY_META[nextLevel].role;
      item.timeline.splice(item.timeline.length - 1, 0, {
        title: `नागरिक अपील पर सीधे ${AUTHORITY_META[nextLevel].title} को एस्केलेट किया गया`,
        time: 'अभी (Just Now)',
        remark: 'निचले स्तर की कार्रवाई से असंतुष्ट होने पर उच्चतम प्राधिकारी को हस्तांतरित।',
        done: true
      });

      renderTrackerDetails(item.id);
      showToast(`आपकी शिकायत सीधे ${AUTHORITY_META[nextLevel].title} को ट्रांसफर कर दी गई है!`);
    }

    function setRatingStars(count) {
      selectedRating = count;
      const btns = document.querySelectorAll('#starRatingRow .star-btn');
      btns.forEach((b, i) => {
        b.innerHTML = i < count
          ? `<i data-lucide="star" class="w-6 h-6 fill-amber-400 text-amber-400"></i>`
          : `<i data-lucide="star" class="w-6 h-6 text-slate-300"></i>`;
      });
      lucide.createIcons();
    }

    function submitCitizenFeedback() {
      const note = document.getElementById('feedbackNoteInput').value;
      showToast(`धन्यवाद! आपकी ${selectedRating}/5 स्टार रेटिंग राष्ट्रीय स्कोरकार्ड पर दर्ज कर ली गई है।`);
      document.getElementById('feedbackNoteInput').value = '';
    }

    // --- 8. LIVE NATIONAL DASHBOARD ---
    function formatDashboardNumber(value) {
      return Number(value || 0).toLocaleString('en-IN');
    }

    async function loadNationalDashboard(showMessage = false) {
      const errorBox = document.getElementById('nationalDashboardError');
      try {
        const result = await janApiRequest('/api/dashboard/national');
        if (!result || !result.success || !Array.isArray(result.regions)) {
          throw new Error('Dashboard API returned an invalid response');
        }
        STATE_LEADERBOARD = result.regions;
        const totals = result.totals || {};
        document.getElementById('nationalTotal').textContent = formatDashboardNumber(totals.total);
        document.getElementById('nationalPending').textContent = formatDashboardNumber(totals.pending);
        document.getElementById('nationalInProgress').textContent = formatDashboardNumber(totals.in_progress);
        document.getElementById('nationalResolved').textContent = formatDashboardNumber(totals.resolved);
        document.getElementById('nationalResolutionRate').textContent = `${Number(totals.resolution_rate || 0).toFixed(1)}%`;
        document.getElementById('nationalRegionCount').textContent = `${result.region_count || 36} / 36 Regions`;
        const updated = result.last_updated ? new Date(result.last_updated) : new Date();
        document.getElementById('nationalDashboardUpdated').textContent = `Last updated: ${updated.toLocaleString()}`;
        errorBox.classList.add('hidden');
        filterStateTable(document.getElementById('nationalStateSearch')?.value || '');
        await Promise.all([loadDistrictAnalytics(), loadDepartmentAnalytics()]);
        if (showMessage) showToast('National Dashboard live data refreshed successfully.');
      } catch (error) {
        errorBox.textContent = `${error.message || 'Live dashboard data could not be loaded.'} कृपया backend और MySQL connection जाँचें।`;
        errorBox.classList.remove('hidden');
        if (!STATE_LEADERBOARD.length) {
          document.getElementById('stateLeaderboardBody').innerHTML = '<tr><td colspan="9" class="py-8 text-center text-red-600">Live data unavailable. Backend connection required.</td></tr>';
        }
      }
    }

    function renderStateLeaderboard(list) {
      const tbody = document.getElementById('stateLeaderboardBody');
      if (!tbody) return;
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="9" class="py-8 text-center text-slate-500">No matching State / UT found.</td></tr>';
        return;
      }
      tbody.innerHTML = list.map(row => `
        <tr class="hover:bg-slate-50 transition">
          <td class="py-3.5 px-5 font-extrabold text-[#1E3A8A]">${row.rank ? `#${row.rank}` : '—'}</td>
          <td class="py-3.5 px-5 font-extrabold text-slate-900 hc-muted">${row.name}</td>
          <td class="py-3.5 px-5"><span class="px-2.5 py-1 rounded-full text-xs font-bold ${row.type === 'State' ? 'bg-blue-50 text-blue-800' : 'bg-violet-50 text-violet-800'}">${row.type === 'State' ? 'State' : 'Union Territory'}</span></td>
          <td class="py-3.5 px-5 font-extrabold text-slate-800">${formatDashboardNumber(row.total)}</td>
          <td class="py-3.5 px-5 font-bold text-amber-700">${formatDashboardNumber(row.pending)}</td>
          <td class="py-3.5 px-5 font-bold text-blue-700">${formatDashboardNumber(row.in_progress)}</td>
          <td class="py-3.5 px-5 font-extrabold text-emerald-700">${formatDashboardNumber(row.resolved)}</td>
          <td class="py-3.5 px-5 font-bold text-red-700">${formatDashboardNumber(row.rejected)}</td>
          <td class="py-3.5 px-5"><div class="flex items-center gap-2"><div class="w-20 bg-slate-200 h-2 rounded-full overflow-hidden"><div class="bg-emerald-600 h-full" style="width:${Math.max(0, Math.min(100, Number(row.resolution_rate || 0)))}%"></div></div><span class="text-xs font-extrabold">${Number(row.resolution_rate || 0).toFixed(1)}%</span></div></td>
        </tr>
      `).join('');
    }

    function filterStateTable(query) {
      const q = String(query || '').trim().toLowerCase();
      const filtered = STATE_LEADERBOARD.filter(row => `${row.name} ${row.type}`.toLowerCase().includes(q));
      renderStateLeaderboard(filtered);
    }


    async function loadDistrictAnalytics() {
      const body = document.getElementById('districtAnalyticsBody');
      if (!body) return;
      const state = document.getElementById('districtStateFilter')?.value || '';
      body.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-slate-500">Loading...</td></tr>';
      try {
        const url = '/api/dashboard/districts' + (state ? `?state=${encodeURIComponent(state)}` : '');
        const result = await janApiRequest(url);
        if (!result.success || !Array.isArray(result.districts)) throw new Error('District data format is invalid');
        if (body.dataset.stateOptionsLoaded !== 'yes') {
          const select = document.getElementById('districtStateFilter');
          if (select) {
            const previous = select.value;
            select.innerHTML = '<option value="">All States / UTs</option>' + STATE_LEADERBOARD.map(r => `<option value="${escapeDashboardHtml(r.name)}">${escapeDashboardHtml(r.name)}</option>`).join('');
            select.value = previous;
          }
          body.dataset.stateOptionsLoaded = 'yes';
        }
        body.innerHTML = result.districts.length ? result.districts.map(row => `<tr><td class="p-3 font-bold">${row.rank}</td><td class="p-3">${escapeDashboardHtml(row.state)}</td><td class="p-3 font-semibold">${escapeDashboardHtml(row.district)}</td><td class="p-3 font-bold">${formatDashboardNumber(row.total)}</td><td class="p-3 text-amber-700 font-semibold">${formatDashboardNumber(row.pending)}</td><td class="p-3 text-emerald-700 font-semibold">${formatDashboardNumber(row.resolved)}</td></tr>`).join('') : '<tr><td colspan="6" class="p-6 text-center text-slate-500">No complaint records found for this filter.</td></tr>';
        document.getElementById('districtAnalyticsMeta').textContent = `${result.count} district/location groups · MySQL data · Updated ${new Date(result.last_updated).toLocaleString()}`;
      } catch (error) {
        body.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-red-600">${escapeDashboardHtml(error.message || 'District data unavailable')}</td></tr>`;
      }
    }

    async function loadDepartmentAnalytics() {
      const body = document.getElementById('departmentAnalyticsBody');
      if (!body) return;
      body.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-slate-500">Loading...</td></tr>';
      try {
        const result = await janApiRequest('/api/dashboard/departments');
        if (!result.success || !Array.isArray(result.departments)) throw new Error('Department data format is invalid');
        body.innerHTML = result.departments.length ? result.departments.map(row => `<tr><td class="p-3 font-bold">${row.rank}</td><td class="p-3 font-semibold">${escapeDashboardHtml(row.department)}</td><td class="p-3 font-bold">${formatDashboardNumber(row.total)}</td><td class="p-3 text-amber-700 font-semibold">${formatDashboardNumber(row.pending)}</td><td class="p-3 text-blue-700 font-semibold">${formatDashboardNumber(row.in_progress)}</td><td class="p-3 text-emerald-700 font-semibold">${formatDashboardNumber(row.resolved)}</td></tr>`).join('') : '<tr><td colspan="6" class="p-6 text-center text-slate-500">No active departments found.</td></tr>';
        document.getElementById('departmentAnalyticsMeta').textContent = `${result.count} active departments · MySQL data · Updated ${new Date(result.last_updated).toLocaleString()}`;
      } catch (error) {
        body.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-red-600">${escapeDashboardHtml(error.message || 'Department data unavailable')}</td></tr>`;
      }
    }

    function escapeDashboardHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    // Keep the dashboard fresh while the page remains open.
    if (nationalDashboardTimer) clearInterval(nationalDashboardTimer);
    nationalDashboardTimer = setInterval(() => {
      if (!document.getElementById('view-dashboard')?.classList.contains('hidden')) {
        loadNationalDashboard();
      }
    }, 30000);


    // ADMIN CONTROL PANEL: all records are loaded from Flask/MySQL.
    let currentAdmin = null;
    let adminDepartments = [];
    let adminOfficers = [];
    let adminComplaints = [];
    let adminCitizens = [];
    let adminPasswordHelpRequests = [];

    async function handleAdminLogin(event) {
      event.preventDefault();
      const button = document.getElementById('adminLoginButton');
      button.disabled = true; button.textContent = 'Logging in...';
      try {
        const result = await janApiRequest('/api/admin/login', 'POST', {
          mobile: document.getElementById('adminMobile').value.trim(),
          password: document.getElementById('adminPassword').value
        });
        currentAdmin = result.admin;
        document.getElementById('adminLoginPanel').classList.add('hidden');
        document.getElementById('adminDashboardPanel').classList.remove('hidden');
        document.getElementById('adminWelcome').textContent = `Welcome, ${currentAdmin.full_name}`;
        document.getElementById('adminMobile').value = '';
        document.getElementById('adminPassword').value = '';
        await loadAdminData();
        showToast(result.message || 'Admin login successful');
      } catch (error) { showToast(error.message, 'warning'); }
      finally { button.disabled = false; button.textContent = 'Admin Login'; }
    }

    async function checkAdminSession() {
      try {
        const result = await janApiRequest('/api/admin/me');
        currentAdmin = result.admin;
        document.getElementById('adminLoginPanel').classList.add('hidden');
        document.getElementById('adminDashboardPanel').classList.remove('hidden');
        document.getElementById('adminWelcome').textContent = `Welcome, ${currentAdmin.full_name}`;
        await loadAdminData();
      } catch (_) { /* No admin session */ }
    }

    async function loadAdminData() {
      await loadAdminDepartments();
      await Promise.all([loadAdminOfficers(), loadAdminComplaints(), loadAdminCitizens(), loadAdminPasswordHelp()]);
    }

    // Refresh all Admin Panel data from the live database.
    async function refreshAdminPanel() {
      const button = document.getElementById('refreshAdminPanelButton');
      if (button) { button.disabled = true; button.textContent = 'Refreshing...'; }
      try {
        await loadAdminDepartments();
        await Promise.all([loadAdminOfficers(), loadAdminComplaints(), loadAdminCitizens(), loadAdminPasswordHelp()]);
        showToast('Admin Panel data refreshed successfully');
      } catch (error) {
        showToast(error.message || 'Could not refresh Admin Panel', 'warning');
      } finally {
        if (button) { button.disabled = false; button.textContent = 'Refresh All Data'; }
      }
    }

    async function loadAdminDepartments() {
      const result = await janApiRequest('/api/admin/department-catalog');
      adminDepartments = result.departments || [];
      renderOfficerDepartmentOptions(adminDepartments);
    }

    function renderOfficerDepartmentOptions(list) {
      const select = document.getElementById('officerDepartmentSelect');
      if (!select) return;
      const groups = new Map();
      list.forEach(d => {
        const parts = String(d.name).split(' | ');
        const group = parts.length > 1 ? parts[0] : 'Other / Existing Departments';
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(d);
      });
      select.innerHTML = '<option value="">Select Department / Government Office</option>' +
        Array.from(groups.entries()).map(([group, items]) =>
          `<optgroup label="${escapeOfficerHtml(group)}">${items.map(d =>
            `<option value="${Number(d.id)}">${escapeOfficerHtml(d.name.replace(/^.*? \| /, ''))}</option>`
          ).join('')}</optgroup>`
        ).join('');
    }

    function filterOfficerDepartments(value) {
      const query = String(value || '').trim().toLowerCase();
      const filtered = !query ? adminDepartments : adminDepartments.filter(d => d.name.toLowerCase().includes(query));
      renderOfficerDepartmentOptions(filtered);
    }

    async function createOfficer(event) {
      event.preventDefault();
      const form = event.currentTarget;
      const button = document.getElementById('createOfficerButton');
      const data = Object.fromEntries(new FormData(form).entries());
      data.department_id = Number(data.department_id);
      button.disabled = true; button.textContent = 'Creating...';
      try {
        const result = await janApiRequest('/api/admin/officers', 'POST', data);
        form.reset();
        showToast(result.message || 'Officer created');
        await loadAdminOfficers();
      } catch (error) { showToast(error.message, 'warning'); }
      finally { button.disabled = false; button.textContent = 'Create Officer Account'; }
    }

    async function loadAdminOfficers() {
      try {
        const result = await janApiRequest('/api/admin/officers');
        adminOfficers = result.officers || [];
        renderAdminOfficers(adminOfficers);
      } catch (error) { showToast(error.message, 'warning'); }
    }


    function renderAdminOfficers(rows) {
      const box = document.getElementById('adminOfficersList');
      if (!box) return;
      box.innerHTML = rows.length ? `<table class="w-full min-w-[850px] text-left border-collapse"><thead><tr class="bg-slate-100 text-slate-700 text-xs"><th class="p-3">Officer ID</th><th class="p-3">Name</th><th class="p-3">Employee Code</th><th class="p-3">Designation</th><th class="p-3">Department</th><th class="p-3">Mobile</th><th class="p-3">Action</th></tr></thead><tbody class="divide-y text-sm">${rows.map(o => `<tr class="hover:bg-slate-50"><td class="p-3">${Number(o.id)}</td><td class="p-3 font-semibold">${escapeOfficerHtml(o.full_name)}</td><td class="p-3">${escapeOfficerHtml(o.employee_code)}</td><td class="p-3">${escapeOfficerHtml(o.designation || 'Officer')}</td><td class="p-3">${escapeOfficerHtml(o.department)}</td><td class="p-3">${escapeOfficerHtml(o.mobile)}</td><td class="p-3"><button type="button" onclick="deleteOfficer(${Number(o.id)})" class="bg-red-600 hover:bg-red-700 text-white rounded-lg px-3 py-2 text-xs font-bold">Deactivate</button></td></tr>`).join('')}</tbody></table>` : '<p class="p-4">अभी कोई active Officer account नहीं है।</p>';
    }

    function filterAdminOfficers(query) {
      const q = String(query || '').trim().toLowerCase();
      renderAdminOfficers(adminOfficers.filter(o => [o.full_name, o.employee_code, o.mobile, o.department, o.designation].some(v => String(v || '').toLowerCase().includes(q))));
    }

    async function deleteOfficer(officerId) {
      const officer = adminOfficers.find(item => Number(item.id) === Number(officerId));
      const officerName = officer ? officer.full_name : 'इस Officer';
      const confirmed = window.confirm(`क्या आप ${officerName} का Officer account delete करना चाहते हैं? Login बंद होगा और उसकी खुली complaints unassign हो जाएँगी। पुरानी complaint history सुरक्षित रहेगी।`);
      if (!confirmed) return;
      try {
        const result = await janApiRequest(`/api/admin/officers/${officerId}`, 'DELETE');
        showToast(result.message || 'Officer account deleted');
        await loadAdminOfficers();
        await loadAdminComplaints();
      } catch (error) {
        showToast(error.message, 'warning');
      }
    }

    async function loadAdminComplaints() {
      try {
        const result = await janApiRequest('/api/admin/complaints');
        adminComplaints = result.complaints || [];
        const counts = adminComplaints.reduce((a, c) => { a.total++; if (c.status === 'Submitted') a.submitted++; if (c.status === 'Resolved') a.resolved++; return a; }, {total:0, submitted:0, resolved:0});
        document.getElementById('adminTotal').textContent = counts.total;
        document.getElementById('adminSubmitted').textContent = counts.submitted;
        document.getElementById('adminResolved').textContent = counts.resolved;
        const body = document.getElementById('adminComplaintsBody');
        body.innerHTML = adminComplaints.length ? adminComplaints.map(c => {
          const matching = adminOfficers.filter(o => Number(o.department_id) === Number(c.department_id));
          const opts = matching.map(o => `<option value="${Number(o.id)}">${escapeOfficerHtml(o.full_name)} (${escapeOfficerHtml(o.employee_code)})</option>`).join('');
          return `<tr><td class="p-3 font-bold">${escapeOfficerHtml(c.complaint_number)}</td><td class="p-3">${escapeOfficerHtml(c.citizen_name)}</td><td class="p-3">${escapeOfficerHtml(c.department)}</td><td class="p-3">${escapeOfficerHtml(c.subject)}${(c.documents || []).length ? `<div class="mt-1">${c.documents.map(d => `<a class="text-xs text-blue-700 underline mr-2" href="${JAN_API}${d.download_url}" target="_blank" rel="noopener">📎 ${escapeOfficerHtml(d.name)}</a>`).join('')}</div>` : ''}</td><td class="p-3">${escapeOfficerHtml(c.status)}</td><td class="p-3"><div class="flex gap-2"><select id="assignOfficer-${Number(c.id)}" class="border rounded-lg p-2 text-xs"><option value="">Select officer</option>${opts}</select><button onclick="assignComplaint(${Number(c.id)})" class="bg-emerald-600 text-white rounded-lg px-3 py-2 text-xs font-bold" ${matching.length ? '' : 'disabled'}>Assign</button><button type="button" onclick="deleteUnassignedComplaint(${Number(c.id)})" class="bg-red-600 hover:bg-red-700 text-white rounded-lg px-3 py-2 text-xs font-bold">Delete</button></div></td></tr>`;
        }).join('') : '<tr><td colspan="6" class="p-4 text-center text-slate-500">अभी कोई शिकायत उपलब्ध नहीं है।</td></tr>';
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function loadAdminCitizens() {
      try {
        const result = await janApiRequest('/api/admin/citizens');
        adminCitizens = result.citizens || [];
        renderAdminCitizens(adminCitizens);
      } catch (error) { showToast(error.message, 'warning'); }
    }

    function renderAdminCitizens(rows) {
      const box = document.getElementById('adminCitizensList');
      if (!box) return;
      box.innerHTML = rows.length ? `<table class="w-full min-w-[850px] text-left border-collapse"><thead><tr class="bg-slate-100 text-slate-700 text-xs"><th class="p-3">Citizen ID</th><th class="p-3">Full Name</th><th class="p-3">Mobile</th><th class="p-3">Email</th><th class="p-3">Registration Date</th><th class="p-3">Status</th><th class="p-3">Action</th></tr></thead><tbody class="divide-y text-sm">${rows.map(c => `<tr class="hover:bg-slate-50"><td class="p-3">${Number(c.id)}</td><td class="p-3 font-semibold">${escapeOfficerHtml(c.full_name)}</td><td class="p-3">${escapeOfficerHtml(c.mobile)}</td><td class="p-3">${escapeOfficerHtml(c.email || 'Not provided')}</td><td class="p-3">${formatJanDate(c.created_at)}</td><td class="p-3"><span class="rounded-full bg-emerald-100 text-emerald-800 px-2 py-1 text-xs font-bold">${escapeOfficerHtml(c.status || 'Active')}</span></td><td class="p-3"><button type="button" onclick="deleteCitizen(${Number(c.id)})" class="bg-red-600 hover:bg-red-700 text-white rounded-lg px-3 py-2 text-xs font-bold">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p class="p-4">अभी कोई citizen account उपलब्ध नहीं है।</p>';
    }
    function filterAdminCitizens(query) {
      const q = String(query || '').trim().toLowerCase();
      renderAdminCitizens(adminCitizens.filter(c => [c.full_name, c.mobile, c.email].some(v => String(v || '').toLowerCase().includes(q))));
    }

    async function deleteCitizen(citizenId) {
      const citizen = adminCitizens.find(c => Number(c.id) === Number(citizenId));
      if (!citizen) return;
      const confirmed = window.confirm(`PERMANENT DELETE WARNING\n\nक्या आप ${citizen.full_name} का account हमेशा के लिए delete करना चाहते हैं?\n\nइस नागरिक की सभी complaints, complaint history, feedback, password reset/help records और uploaded documents भी हमेशा के लिए delete हो जाएँगे। यह कार्रवाई वापस नहीं की जा सकती।`);
      if (!confirmed) return;
      try {
        const result = await janApiRequest(`/api/admin/citizens/${citizenId}`, 'DELETE');
        showToast(result.message || 'Citizen permanently deleted');
        await Promise.all([loadAdminCitizens(), loadAdminComplaints()]);
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function loadAdminPasswordHelp() {
      try {
        const result = await janApiRequest('/api/admin/password-help');
        adminPasswordHelpRequests = result.requests || [];
        const box = document.getElementById('adminPasswordHelpList');
        box.innerHTML = adminPasswordHelpRequests.length ? adminPasswordHelpRequests.map(r => `<div class="border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3"><div><strong>${escapeOfficerHtml(r.citizen_name)}</strong><div>${escapeOfficerHtml(r.mobile)} · ${escapeOfficerHtml(r.email || 'Email not provided')}</div><div class="text-xs text-slate-500">${formatJanDate(r.created_at)} · ${escapeOfficerHtml(r.status)}</div></div><div class="flex gap-2"><button type="button" onclick="issueTemporaryPassword(${Number(r.id)})" class="bg-orange-600 text-white rounded-lg px-3 py-2 text-xs font-bold" ${r.status === 'resolved' ? 'disabled' : ''}>Generate Temp Password</button><button type="button" onclick="resolvePasswordHelp(${Number(r.id)})" class="bg-emerald-700 text-white rounded-lg px-3 py-2 text-xs font-bold" ${r.status === 'resolved' ? 'disabled' : ''}>${r.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}</button></div></div>`).join('') : '<p>No password-help requests at the moment.</p>';
      } catch (error) { showToast(error.message, 'warning'); }
    }


    async function issueTemporaryPassword(requestId) {
      const requestItem = adminPasswordHelpRequests.find(r => Number(r.id) === Number(requestId));
      if (!requestItem || !window.confirm(`क्या आप ${requestItem.mobile} के लिए temporary password generate करके मौजूदा password reset करना चाहते हैं? इसे केवल verified private channel से citizen को दें।`)) return;
      try {
        const result = await janApiRequest(`/api/admin/password-help/${requestId}/temporary-password`, 'POST', {});
        window.alert(`Temporary password (इसे सुरक्षित तरीके से citizen को दें):\n\n${result.temporary_password}\n\nइसे किसी public जगह share न करें।`);
        await loadAdminPasswordHelp();
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function resolvePasswordHelp(requestId) {
      try {
        const result = await janApiRequest(`/api/admin/password-help/${requestId}/resolve`, 'PATCH', {});
        showToast(result.message || 'Request resolved');
        await loadAdminPasswordHelp();
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function deleteUnassignedComplaint(complaintId) {
      const complaint = adminComplaints.find(item => Number(item.id) === Number(complaintId));
      if (!complaint) return;
      const confirmed = window.confirm(`क्या आप शिकायत ${complaint.complaint_number} को स्थायी रूप से delete करना चाहते हैं? इसकी complaint history, feedback और attached documents भी हट जाएँगे। यह कार्रवाई वापस नहीं की जा सकती।`);
      if (!confirmed) return;
      try {
        const result = await janApiRequest(`/api/admin/complaints/${complaintId}`, 'DELETE');
        showToast(result.message || 'Complaint deleted successfully');
        await loadAdminComplaints();
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function assignComplaint(complaintId) {
      const select = document.getElementById(`assignOfficer-${complaintId}`);
      const officerId = Number(select.value);
      if (!officerId) { showToast('पहले Officer चुनें', 'warning'); return; }
      try {
        const result = await janApiRequest(`/api/admin/complaints/${complaintId}/assign`, 'PATCH', {officer_id: officerId});
        showToast(result.message || 'Complaint assigned');
        // The assigned complaint is removed from the Admin queue and is now visible to its officer.
        await Promise.all([loadAdminComplaints(), loadAdminOfficers()]);
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function adminLogout() {
      try {
        await janApiRequest('/api/auth/logout', 'POST');
        currentAdmin = null;
        document.getElementById('adminDashboardPanel').classList.add('hidden');
        document.getElementById('adminLoginPanel').classList.remove('hidden');
        showToast('Admin logged out');
      } catch (error) { showToast(error.message, 'warning'); }
    }

    // REAL OFFICER DESK: all complaint data is loaded from Flask/MySQL APIs.
    let currentOfficer = null;

    function escapeOfficerHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }

    function formatJanDate(value) {
      if (!value) return 'समय उपलब्ध नहीं';
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    }

    function renderComplaintHistory(history = []) {
      if (!history.length) return '<p class="text-sm text-slate-500">अभी तक कोई अतिरिक्त कार्रवाई दर्ज नहीं है।</p>';
      return `<ol class="space-y-3">${history.map((entry, index) => `
        <li class="border-l-2 border-blue-200 pl-4 relative">
          <span class="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-blue-600"></span>
          <div class="flex flex-wrap gap-2 items-center">
            <strong class="text-sm text-slate-800">${escapeOfficerHtml(entry.new_status || 'Update')}</strong>
            <span class="text-xs text-slate-500">${escapeOfficerHtml(formatJanDate(entry.created_at))}</span>
          </div>
          ${entry.old_status ? `<p class="text-xs text-slate-500 mt-0.5">${escapeOfficerHtml(entry.old_status)} → ${escapeOfficerHtml(entry.new_status)}</p>` : ''}
          <p class="text-sm text-slate-700 mt-1 whitespace-pre-wrap">${escapeOfficerHtml(entry.remarks || 'कोई टिप्पणी नहीं')}</p>
        </li>`).join('')}</ol>`;
    }

    function renderOfficerList(complaints = []) {
      const container = document.getElementById('officerListContainer');
      document.getElementById('officerComplaintCount').textContent = `${complaints.length} शिकायतें`;
      if (!complaints.length) {
        container.innerHTML = '<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">अभी आपके नाम कोई शिकायत आवंटित नहीं है।</div>';
        return;
      }
      container.innerHTML = complaints.map(item => `
        <article class="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#0B192C] text-white">${escapeOfficerHtml(item.complaint_number)}</span>
            <span class="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900">${escapeOfficerHtml(item.status)}</span>
            <span class="text-xs text-slate-500">${escapeOfficerHtml(item.state || '')} ${item.district ? '• ' + escapeOfficerHtml(item.district) : ''}</span>
          </div>
          <div><h5 class="font-extrabold text-slate-900">${escapeOfficerHtml(item.subject)}</h5><p class="text-sm text-slate-600 mt-1 whitespace-pre-wrap">${escapeOfficerHtml(item.description)}</p><p class="text-xs text-slate-500 mt-2">शिकायतकर्ता: ${escapeOfficerHtml(item.citizen_name)} • विभाग: ${escapeOfficerHtml(item.department)}</p></div>
          <details class="border border-slate-200 rounded-xl p-4" ${item.history && item.history.length ? '' : ''}>
            <summary class="cursor-pointer font-bold text-sm text-[#1E3A8A]">Complaint History / पिछली कार्रवाई (${(item.history || []).length})</summary>
            <div class="mt-4">${renderComplaintHistory(item.history || [])}</div>
          </details>
          ${item.status === 'Resolved' || item.status === 'Rejected' ? `<p class="text-sm font-bold ${item.status === 'Resolved' ? 'text-emerald-700' : 'text-red-700'}">यह शिकायत ${item.status === 'Resolved' ? 'निस्तारित' : 'अस्वीकृत'} की जा चुकी है।</p>` : `
          <form onsubmit="updateOfficerComplaint(event, ${Number(item.id)})" class="space-y-3 border-t border-slate-100 pt-4">
            <h6 class="font-extrabold text-slate-900">Action Taken Report (ATR)</h6>
            <div class="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-2">
              <label class="text-xs font-bold text-slate-600">नया Status
                <select name="status" required class="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"><option value="In Progress" ${item.status === 'In Progress' ? 'selected' : ''}>In Progress</option><option value="Resolved">Resolved</option><option value="Rejected">Rejected</option></select>
              </label>
              <label class="text-xs font-bold text-slate-600">की गई कार्रवाई का विवरण / Action Taken Remarks
                <textarea name="remarks" required minlength="5" rows="3" class="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" placeholder="जांच, की गई कार्रवाई, परिणाम और आगे की प्रक्रिया लिखें (कम से कम 5 अक्षर)"></textarea>
              </label>
            </div>
            <button type="submit" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-5 py-2.5 text-sm font-extrabold">Submit Action Taken Report</button>
          </form>`}
        </article>`).join('');
    }

    async function handleOfficerLogin(event) {
      event.preventDefault();
      const button = document.getElementById('officerLoginButton');
      button.disabled = true; button.textContent = 'Logging in...';
      try {
        const result = await janApiRequest('/api/officer/login', 'POST', {
          employee_code: document.getElementById('officerEmployeeCode').value.trim(),
          password: document.getElementById('officerPassword').value
        });
        currentOfficer = result.officer;
        document.getElementById('officerLoginForm').reset();
        showOfficerDashboard(currentOfficer);
        await loadOfficerComplaints();
        showToast(result.message || 'Officer login successful');
      } catch (error) { showToast(error.message, 'warning'); }
      finally { button.disabled = false; button.textContent = 'Login to Officer Desk'; }
    }

    function showOfficerDashboard(officer) {
      document.getElementById('officerLoginPanel').classList.add('hidden');
      document.getElementById('officerDashboard').classList.remove('hidden');
      document.getElementById('officerWelcome').textContent = `${officer.full_name} (${officer.employee_code})`;
      document.getElementById('officerDepartment').textContent = `${officer.designation || 'अधिकारी'} • ${officer.department}`;
    }

    async function loadOfficerComplaints() {
      try {
        const result = await janApiRequest('/api/officer/complaints');
        renderOfficerList(result.complaints || []);
      } catch (error) {
        if (error.message.toLowerCase().includes('login')) resetOfficerDesk();
        showToast(error.message, 'warning');
      }
    }

    async function updateOfficerComplaint(event, complaintId) {
      event.preventDefault();
      const form = event.currentTarget;
      const data = { status: form.elements.status.value, remarks: form.elements.remarks.value.trim() };
      try {
        const result = await janApiRequest(`/api/officer/complaints/${complaintId}/status`, 'PATCH', data);
        showToast(result.message || 'Complaint updated');
        await loadOfficerComplaints();
      } catch (error) { showToast(error.message, 'warning'); }
    }

    async function handleOfficerLogout() {
      try {
        const result = await janApiRequest('/api/officer/logout', 'POST');
        resetOfficerDesk(); showToast(result.message || 'Logged out');
      } catch (error) { showToast(error.message, 'warning'); }
    }

    function resetOfficerDesk() {
      currentOfficer = null;
      document.getElementById('officerDashboard').classList.add('hidden');
      document.getElementById('officerLoginPanel').classList.remove('hidden');
      document.getElementById('officerListContainer').innerHTML = '';
    }

    async function checkOfficerSession() {
      try {
        const result = await janApiRequest('/api/officer/me');
        currentOfficer = result.officer;
        showOfficerDashboard(currentOfficer);
        await loadOfficerComplaints();
      } catch (_) { /* No active officer session */ }
    }

// ======================================
// JAN NIVARAN CITIZEN AUTHENTICATION
// Password login + email reset link + admin help
// ======================================
const JAN_API = `http://${window.location.hostname || "127.0.0.1"}:5000`;
let csrfTokenCache = null;

function showCitizenAuthView(view) {
  ["loginForm", "registerForm", "forgotForm", "emailResetForm", "userAccountPanel"].forEach(id => document.getElementById(id)?.classList.add("hidden"));
  document.getElementById(view === "login" ? "loginForm" : view === "register" ? "registerForm" : "forgotForm").classList.remove("hidden");
  const tabs = document.getElementById("citizenAuthTabs");
  tabs.classList.toggle("hidden", view === "forgot");
  ["login", "register"].forEach(name => {
    const button = document.getElementById(name === "login" ? "authTabLogin" : "authTabRegister");
    button.className = name === view ? "rounded-xl p-2.5 font-bold bg-blue-900 text-white" : "rounded-xl p-2.5 font-bold bg-slate-100 text-slate-700";
  });
}

function openAuthModal(type = "login") {
  const modal = document.getElementById("authModal");
  modal.classList.remove("hidden"); modal.classList.add("flex");
  if (type === "register") showCitizenAuthView("register");
  else showCitizenAuthView("login");
}
function closeAuthModal() {
  const modal = document.getElementById("authModal");
  modal.classList.add("hidden"); modal.classList.remove("flex");
}

async function janApiRequest(endpoint, method = "GET", body = null) {
  const upperMethod = method.toUpperCase();
  const headers = { "Content-Type": "application/json" };
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    if (!csrfTokenCache) {
      const csrfResponse = await fetch(`${JAN_API}/api/auth/csrf`, { credentials: "include", cache: "no-store" });
      const csrfData = await csrfResponse.json();
      if (!csrfResponse.ok || !csrfData.csrf_token) throw new Error("Security token could not be obtained. Refresh the page.");
      csrfTokenCache = csrfData.csrf_token;
    }
    headers["X-CSRF-Token"] = csrfTokenCache;
  }
  const options = { method: upperMethod, credentials: "include", headers, cache: "no-store" };
  if (body !== null) options.body = JSON.stringify(body);
  const url = upperMethod === "GET" ? `${JAN_API}${endpoint}${endpoint.includes("?") ? "&" : "?"}_refresh=${Date.now()}` : `${JAN_API}${endpoint}`;
  const response = await fetch(url, options);
  const result = await response.json().catch(() => ({}));
  if (result.csrf_token) csrfTokenCache = result.csrf_token;
  if (response.status === 403 && String(result.message || "").toLowerCase().includes("security token")) csrfTokenCache = null;
  if (!response.ok) throw new Error(result.message || "Request failed");
  return result;
}

async function janApiUploadRequest(endpoint, formData) {
  if (!csrfTokenCache) {
    const csrfResponse = await fetch(`${JAN_API}/api/auth/csrf`, { credentials: 'include', cache: 'no-store' });
    const csrfData = await csrfResponse.json();
    if (!csrfResponse.ok || !csrfData.csrf_token) throw new Error('Security token could not be obtained. Refresh the page.');
    csrfTokenCache = csrfData.csrf_token;
  }
  const response = await fetch(`${JAN_API}${endpoint}`, { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrfTokenCache }, body: formData, cache: 'no-store' });
  const result = await response.json().catch(() => ({}));
  if (result.csrf_token) csrfTokenCache = result.csrf_token;
  if (response.status === 403 && String(result.message || '').toLowerCase().includes('security token')) csrfTokenCache = null;
  if (!response.ok) throw new Error(result.message || 'Complaint upload failed');
  return result;
}

function normalizeCitizenMobile(value) { return String(value || "").replace(/[\s+()-]/g, ""); }

async function handleRegister(event) {
  event.preventDefault();
  const mobile = normalizeCitizenMobile(document.getElementById("registerMobile").value);
  const password = document.getElementById("registerPassword").value;
  const confirm = document.getElementById("registerConfirmPassword").value;
  const email = document.getElementById("registerEmail").value.trim();
  if (!email) { showToast("Password recovery ke liye email address zaroori hai", "warning"); return; }
  if (!/^[6-9]\d{9}$/.test(mobile)) { showToast("Valid 10-digit mobile number enter karein", "warning"); return; }
  if (password.length < 12 || password !== confirm) { showToast("Password kam se kam 12 characters ka ho aur dono password match karein", "warning"); return; }
  try {
    const result = await janApiRequest("/api/auth/register", "POST", {
      full_name: document.getElementById("registerName").value.trim(), mobile,
      email, password
    });
    document.getElementById("registerForm").reset();
    showCitizenAuthView("login"); document.getElementById("loginMobile").value = mobile;
    showToast(result.message || "Registration successful");
  } catch (error) { showToast(error.message, "warning"); }
}

async function requestEmailReset() {
  const mobile = normalizeCitizenMobile(document.getElementById("forgotMobile").value);
  const email = document.getElementById("forgotEmail").value.trim();
  if (!/^[6-9]\d{9}$/.test(mobile) || !email) { showToast("Registered mobile aur email enter karein", "warning"); return; }
  try {
    const result = await janApiRequest("/api/auth/password/reset-request", "POST", { mobile, email });
    showToast(result.message || "If details match, reset link has been emailed");
  } catch (error) { showToast(error.message, "warning"); }
}

async function requestAdminHelp() {
  const mobile = normalizeCitizenMobile(document.getElementById("forgotMobile").value);
  const email = document.getElementById("forgotEmail").value.trim();
  if (!/^[6-9]\d{9}$/.test(mobile)) { showToast("Registered mobile number enter karein", "warning"); return; }
  try {
    const result = await janApiRequest("/api/auth/password/admin-help", "POST", { mobile, email });
    showToast(result.message || "Admin help request submitted");
  } catch (error) { showToast(error.message, "warning"); }
}

async function confirmEmailReset(event) {
  event.preventDefault();
  const password = document.getElementById("emailResetPassword").value;
  const confirm = document.getElementById("emailResetConfirm").value;
  const token = document.getElementById("emailResetToken").value;
  if (password.length < 12 || password !== confirm) { showToast("Password 12+ characters ka ho aur dono match karein", "warning"); return; }
  try {
    const result = await janApiRequest("/api/auth/password/reset-confirm", "POST", { token, new_password: password });
    document.getElementById("emailResetForm").reset();
    showCitizenAuthView("login");
    showToast(result.message || "Password reset successful");
    const url = new URL(window.location.href); url.searchParams.delete("reset_token"); window.history.replaceState({}, "", url.toString());
  } catch (error) { showToast(error.message, "warning"); }
}

async function handleLogin(event) {
  event.preventDefault();
  const data = { mobile: normalizeCitizenMobile(document.getElementById("loginMobile").value), password: document.getElementById("loginPassword").value };
  try {
    const result = await janApiRequest("/api/auth/login", "POST", data);
    document.getElementById("loginForm").reset(); showUserAccount(result.user); showToast(result.message);
  } catch (error) { showToast(error.message, "warning"); }
}

let currentCitizenUser = null;
let citizenComplaintCache = [];

function showUserAccount(user) {
  currentCitizenUser = user;
  refreshLodgeCitizenSession();
  ["loginForm", "registerForm", "forgotForm"].forEach(id => document.getElementById(id).classList.add("hidden"));
  document.getElementById("citizenAuthTabs").classList.add("hidden");
  document.getElementById("userAccountPanel").classList.remove("hidden");
  document.getElementById("loggedInUser").textContent = `${user.full_name} | ${user.mobile}`;
  document.getElementById("citizenDashboardNavBtn").classList.remove("hidden");
  document.getElementById("citizenWelcomeName").textContent = user.full_name || "Citizen";
  document.getElementById("citizenProfileName").textContent = user.full_name || "—";
  document.getElementById("citizenProfileMobile").textContent = user.mobile || "—";
  closeAuthModal();
  switchTab("citizen");
}

async function checkCitizenSession() {
  try { const result = await janApiRequest("/api/auth/me"); showUserAccount(result.user); refreshLodgeCitizenSession(); }
  catch (_) { document.getElementById("citizenDashboardNavBtn").classList.add("hidden"); refreshLodgeCitizenSession(); }
}

function citizenStatusKey(status) {
  const value = String(status || "").toLowerCase();
  if (value.includes("resolv") || value.includes("closed") || value.includes("निस्तारित")) return "resolved";
  if (value.includes("progress") || value.includes("action") || value.includes("कार्यवाही")) return "progress";
  return "pending";
}

function citizenStatusBadge(status) {
  const key = citizenStatusKey(status);
  const styles = key === "resolved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : key === "progress" ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-amber-50 text-amber-700 border-amber-200";
  return `<span class="inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${styles}">${escapeCitizenHtml(status || "Submitted")}</span>`;
}

function escapeCitizenHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[char]));
}

async function loadCitizenDashboard() {
  const list = document.getElementById("citizenComplaintsList");
  if (!currentCitizenUser) { list.innerHTML = '<p class="text-sm text-slate-500">Citizen login required.</p>'; return; }
  list.innerHTML = '<p class="text-sm text-slate-500">आपकी शिकायतें लोड हो रही हैं...</p>';
  try {
    const result = await janApiRequest("/api/complaints/my");
    citizenComplaintCache = Array.isArray(result.complaints) ? result.complaints : [];
    const counts = { total: citizenComplaintCache.length, pending: 0, progress: 0, resolved: 0 };
    citizenComplaintCache.forEach(item => counts[citizenStatusKey(item.status)]++);
    document.getElementById("citizenStatTotal").textContent = counts.total;
    document.getElementById("citizenStatPending").textContent = counts.pending;
    document.getElementById("citizenStatProgress").textContent = counts.progress;
    document.getElementById("citizenStatResolved").textContent = counts.resolved;
    renderCitizenComplaints(citizenComplaintCache);
  } catch (error) {
    list.innerHTML = `<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">${escapeCitizenHtml(error.message)}. कृपया दोबारा Login करके कोशिश करें।</div>`;
    ["citizenStatTotal", "citizenStatPending", "citizenStatProgress", "citizenStatResolved"].forEach(id => document.getElementById(id).textContent = "—");
  }
}

function renderCitizenComplaints(items) {
  const list = document.getElementById("citizenComplaintsList");
  if (!items.length) {
    list.innerHTML = `<div class="rounded-2xl border border-dashed border-slate-300 p-8 text-center"><div class="text-3xl mb-2">📄</div><h4 class="font-extrabold text-slate-800">अभी कोई शिकायत उपलब्ध नहीं है</h4><p class="text-sm text-slate-500 mt-1">आपकी दर्ज शिकायतें यहाँ दिखाई देंगी।</p><button type="button" onclick="switchTab('lodge')" class="mt-4 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white">नई शिकायत दर्ज करें</button></div>`;
    return;
  }
  list.innerHTML = items.map(item => `<article class="citizen-complaint-row"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><p class="text-xs font-extrabold text-blue-800">${escapeCitizenHtml(item.complaint_number)}</p><h4 class="font-bold text-slate-900 mt-1">${escapeCitizenHtml(item.subject)}</h4><p class="text-xs text-slate-500 mt-1">${escapeCitizenHtml(item.department)} · ${item.created_at ? new Date(item.created_at).toLocaleString() : ""}</p>${(item.documents || []).length ? `<p class="text-xs mt-2 text-emerald-700 font-bold">📎 ${(item.documents || []).length} document(s) attached</p>` : ''}</div><div class="flex flex-col items-start sm:items-end gap-2">${citizenStatusBadge(item.status)}<button type="button" data-citizen-track="${escapeCitizenHtml(item.complaint_number)}" class="text-xs font-extrabold text-blue-800 hover:underline">View details & history →</button></div></div></article>`).join("");
  list.querySelectorAll("[data-citizen-track]").forEach(button => button.addEventListener("click", () => loadCitizenComplaintDetail(button.getAttribute("data-citizen-track"))));
}

function filterCitizenComplaints(query) {
  const q = String(query || "").trim().toLowerCase();
  renderCitizenComplaints(citizenComplaintCache.filter(item => [item.complaint_number, item.subject, item.department, item.status].some(value => String(value || "").toLowerCase().includes(q))));
}

async function loadCitizenComplaintDetail(complaintNumber) {
  const panel = document.getElementById("citizenComplaintDetail");
  panel.classList.remove("hidden");
  panel.innerHTML = '<p class="text-sm text-slate-500">शिकायत की पूरी जानकारी लोड हो रही है...</p>';
  try {
    const result = await janApiRequest(`/api/complaints/track/${encodeURIComponent(complaintNumber)}`);
    const item = result.complaint;
    const history = Array.isArray(item.history) ? item.history : [];
    const documentLinks = (item.documents || []).map(doc => `<a class="inline-flex mr-2 mb-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100" href="${JAN_API}${doc.download_url}" target="_blank" rel="noopener">📎 ${escapeCitizenHtml(doc.name)}</a>`).join('');
    panel.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-3 mb-4"><div><p class="text-xs font-extrabold text-blue-800">${escapeCitizenHtml(item.complaint_number)}</p><h3 class="text-xl font-extrabold text-slate-900 mt-1">${escapeCitizenHtml(item.subject)}</h3><p class="text-sm text-slate-500 mt-1">${escapeCitizenHtml(item.department)} · ${escapeCitizenHtml([item.district, item.state].filter(Boolean).join(", "))}</p></div>${citizenStatusBadge(item.status)}</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-5"><div class="rounded-xl bg-slate-50 p-3"><span class="text-xs text-slate-500">Submitted</span><p class="font-bold">${item.created_at ? new Date(item.created_at).toLocaleString() : "—"}</p></div><div class="rounded-xl bg-slate-50 p-3"><span class="text-xs text-slate-500">Assigned Officer</span><p class="font-bold">${escapeCitizenHtml(item.assigned_officer?.full_name || "अभी आवंटित नहीं")}</p></div></div>${documentLinks ? `<h4 class="font-extrabold text-slate-900 mb-2">Attached Documents</h4><div class="mb-5">${documentLinks}</div>` : ''}<h4 class="font-extrabold text-slate-900 mb-3">Complaint History / Action Taken</h4><div class="space-y-3">${history.length ? history.map(entry => `<div class="border-l-2 border-blue-300 pl-4 py-1"><p class="font-bold text-sm text-slate-800">${escapeCitizenHtml(entry.new_status || "Update")}</p><p class="text-xs text-slate-500">${entry.created_at ? new Date(entry.created_at).toLocaleString() : ""}</p><p class="text-sm text-slate-600 mt-1">${escapeCitizenHtml(entry.remarks || "No remarks provided")}</p></div>`).join("") : '<p class="text-sm text-slate-500">अभी कोई अतिरिक्त अपडेट उपलब्ध नहीं है।</p>'}</div><button type="button" onclick="document.getElementById('citizenComplaintDetail').classList.add('hidden')" class="mt-5 rounded-xl border px-4 py-2 text-sm font-bold text-slate-700">Close Details</button>`;
  } catch (error) {
    panel.innerHTML = `<p class="text-sm text-red-700">${escapeCitizenHtml(error.message)}</p>`;
  }
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleLogout() {
  try {
    const result = await janApiRequest("/api/auth/logout", "POST");
    currentCitizenUser = null; citizenComplaintCache = [];
    refreshLodgeCitizenSession();
    document.getElementById("citizenDashboardNavBtn").classList.add("hidden");
    document.getElementById("citizenComplaintDetail").classList.add("hidden");
    closeAuthModal(); switchTab("home"); showToast(result.message);
  } catch (error) { showToast(error.message, "warning"); }
}

document.addEventListener("DOMContentLoaded", function() {
  loadComplaintDepartments();
  refreshLodgeCitizenSession();
  checkCitizenSession();
  checkOfficerSession();
  checkAdminSession();
  const resetToken = new URLSearchParams(window.location.search).get("reset_token");
  if (resetToken) {
    const modal = document.getElementById("authModal");
    modal.classList.remove("hidden"); modal.classList.add("flex");
    ["loginForm", "registerForm", "forgotForm", "userAccountPanel"].forEach(id => document.getElementById(id)?.classList.add("hidden"));
    document.getElementById("emailResetForm").classList.remove("hidden");
    document.getElementById("emailResetToken").value = resetToken;
    document.getElementById("citizenAuthTabs").classList.add("hidden");
  }
});

// JAN NIVARAN founder credit: subtle reveal + current copyright year.
document.addEventListener("DOMContentLoaded", function initFounderCredit() {
  const credit = document.getElementById("jnFounderCredit");
  const year = document.getElementById("jnCopyrightYear");
  if (year) year.textContent = String(new Date().getFullYear());
  if (!credit) return;
  if (!("IntersectionObserver" in window)) {
    credit.classList.add("is-visible");
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        credit.classList.add("is-visible");
        observer.unobserve(credit);
      }
    });
  }, { threshold: 0.18 });
  observer.observe(credit);
});