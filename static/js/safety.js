(function () {
  // Accessible text size cycling
  var textSizeBtn = document.getElementById('text-size-btn');
  var textSizeLabel = document.getElementById('text-size-label');
  var safetyMain = document.getElementById('safety-main');
  if (textSizeBtn && textSizeLabel && safetyMain) {
    var sizes = ['Normal', 'Large', 'Extra Large'];
    var idx = 0;
    textSizeBtn.addEventListener('click', function () {
      idx = (idx + 1) % sizes.length;
      textSizeLabel.textContent = 'Text: ' + sizes[idx];
      safetyMain.style.fontSize = idx === 0 ? '' : idx === 1 ? '1.1rem' : '1.2rem';
    });
  }

  // Web Speech API audio narration
  var audioBtn = document.getElementById('audio-listen-btn');
  var audioLabel = document.getElementById('audio-label');
  var audioIcon = document.getElementById('audio-icon');
  var audioStatus = document.getElementById('audio-status');
  var playing = false;

  if (audioBtn) {
    audioBtn.addEventListener('click', function () {
      var lang = document.documentElement.lang === 'ne' ? 'ne' : 'en';
      if (playing) {
        playing = false;
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        if (audioLabel) audioLabel.textContent = 'Listen to Explanation';
        if (audioIcon) audioIcon.textContent = 'volume_up';
        if (audioStatus) audioStatus.textContent = 'Voice guidance available in English & Nepali';
        return;
      }

      var customText = audioBtn.getAttribute(lang === 'ne' ? 'data-speech-ne' : 'data-speech-en');
      if (!customText) {
        var titleEl = document.getElementById('lesson-title');
        var bodyEl = document.getElementById('lesson-body');
        customText = ((titleEl ? titleEl.textContent : '') + '. ' + (bodyEl ? bodyEl.textContent : '')).trim();
      }

      playing = true;
      if (audioLabel) audioLabel.textContent = 'Pause Audio';
      if (audioIcon) audioIcon.textContent = 'pause_circle';
      if (audioStatus) audioStatus.textContent = 'Playing voice summary...';

      if (window.speechSynthesis && customText) {
        window.speechSynthesis.cancel();
        var utter = new SpeechSynthesisUtterance(customText);
        utter.lang = lang === 'ne' ? 'ne-NP' : 'en-US';
        utter.onend = function () {
          playing = false;
          if (audioLabel) audioLabel.textContent = 'Listen to Explanation';
          if (audioIcon) audioIcon.textContent = 'volume_up';
          if (audioStatus) audioStatus.textContent = 'Voice guidance available in English & Nepali';
        };
        window.speechSynthesis.speak(utter);
      }
    });
  }

  // Farmer Safety Corner interactive scenario
  var scenarioFeedback = document.getElementById('scenario-feedback');
  document.querySelectorAll('.scenario-choice').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!scenarioFeedback) return;
      var choice = btn.getAttribute('data-choice');
      scenarioFeedback.hidden = false;
      if (choice === 'correct') {
        scenarioFeedback.className = 'p-gutter-md rounded-lg bg-light-secondary-container text-light-on-secondary-container border border-light-secondary flex items-center gap-gutter-sm';
        scenarioFeedback.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">check_circle</span><span class="font-label text-label-lg">Correct! You never need an OTP to receive money. Keep it secret.</span>';
      } else {
        scenarioFeedback.className = 'p-gutter-md rounded-lg bg-light-error-container text-light-on-error-container border border-light-error flex items-center gap-gutter-sm';
        scenarioFeedback.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">warning</span><span class="font-label text-label-lg">Careful! Sharing an OTP lets scammers take money out of your account.</span>';
      }
    });
  });

  // Digital Safety Lesson step navigation & secure messaging demo
  var stepsScript = document.getElementById('lesson-steps-data');
  if (stepsScript) {
    try {
      var steps = JSON.parse(stepsScript.textContent || '[]');
      var stepIdx = 0;
      var prevBtn = document.getElementById('prev-step-btn');
      var nextBtn = document.getElementById('next-step-btn');
      var renderStep = function () {
        if (!steps.length) return;
        document.getElementById('lesson-title').textContent = steps[stepIdx].title;
        document.getElementById('lesson-body').textContent = steps[stepIdx].body;
        document.getElementById('step-indicator').textContent = 'Step ' + (stepIdx + 1) + ' of ' + steps.length;
      };
      if (prevBtn) prevBtn.addEventListener('click', function () { stepIdx = (stepIdx - 1 + steps.length) % steps.length; renderStep(); });
      if (nextBtn) nextBtn.addEventListener('click', function () { stepIdx = (stepIdx + 1) % steps.length; renderStep(); });
    } catch (e) {}
  }

  function updateMsgDemo(txt) {
    var plainEl = document.getElementById('msg-plain');
    var decEl = document.getElementById('msg-decrypted');
    var lockEl = document.getElementById('msg-locked');
    if (!plainEl || !decEl || !lockEl) return;
    plainEl.textContent = '"' + txt + '"';
    decEl.textContent = '"' + txt + '"';
    try {
      var bytes = new TextEncoder().encode(txt);
      var bin = '';
      bytes.forEach(function (b) { bin += String.fromCharCode(b); });
      lockEl.textContent = btoa(bin).slice(0, 16);
    } catch (e) {
      lockEl.textContent = '***locked***';
    }
  }

  document.querySelectorAll('.demo-msg-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      updateMsgDemo(btn.getAttribute('data-sample') || 'Meet at 4 PM');
    });
  });

  var customDemoInput = document.getElementById('custom-demo-msg');
  if (customDemoInput) {
    customDemoInput.addEventListener('input', function () {
      if (customDemoInput.value.trim()) updateMsgDemo(customDemoInput.value);
    });
  }

  // Picture-Based Safety Quiz
  var quizScript = document.getElementById('quiz-data');
  if (quizScript) {
    try {
      var questions = JSON.parse(quizScript.textContent || '[]');
      var qi = 0;
      var score = 0;
      var answered = false;

      var renderQ = function () {
        answered = false;
        var cur = questions[qi];
        document.getElementById('q-title').textContent = cur.q;
        document.getElementById('q-progress-text').textContent = 'Question ' + (qi + 1) + ' of ' + questions.length;
        document.getElementById('q-progress-bar').style.width = (((qi + 1) / questions.length) * 100) + '%';
        document.getElementById('q-feedback').hidden = true;
        document.querySelectorAll('.quiz-opt').forEach(function (b, i) {
          b.textContent = cur.opts[i] || '';
          b.className = 'quiz-opt text-left min-h-[56px] px-gutter-lg py-gutter-md rounded-lg bg-light-surface-container border border-light-outline-variant hover:border-light-primary font-body text-body-lg text-light-on-surface';
        });
      };

      document.querySelectorAll('.quiz-opt').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (answered) return;
          answered = true;
          var idx = parseInt(btn.getAttribute('data-idx'), 10);
          var fb = document.getElementById('q-feedback');
          fb.hidden = false;
          if (idx === questions[qi].correct) {
            score++;
            document.getElementById('quiz-score').textContent = String(score);
            btn.classList.add('border-light-secondary', 'bg-light-secondary-container');
            fb.className = 'p-gutter-md rounded-lg bg-light-secondary-container text-light-on-secondary-container border border-light-secondary flex items-center gap-gutter-sm';
            fb.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">check_circle</span><span class="font-label text-label-lg">' + questions[qi].explain + '</span>';
          } else {
            btn.classList.add('border-light-error', 'bg-light-error-container');
            fb.className = 'p-gutter-md rounded-lg bg-light-error-container text-light-on-error-container border border-light-error flex items-center gap-gutter-sm';
            fb.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">cancel</span><span class="font-label text-label-lg">Not quite. The safest choice is: ' + questions[qi].opts[questions[qi].correct] + '</span>';
          }
        });
      });

      var nextQBtn = document.getElementById('next-q-btn');
      var tryAgainBtn = document.getElementById('try-again-btn');
      if (nextQBtn) {
        nextQBtn.addEventListener('click', function () {
          qi = (qi + 1) % questions.length;
          renderQ();
        });
      }
      if (tryAgainBtn) {
        tryAgainBtn.addEventListener('click', function () {
          qi = 0;
          score = 0;
          document.getElementById('quiz-score').textContent = '0';
          renderQ();
        });
      }
    } catch (e) {}
  }
})();
