// ---- CONFIG ----
// Supabase Edge Function that saves suggestions (see study-report/README.md).
var SUGGEST_URL = 'https://udjisdomzfzijvhnohwv.supabase.co/functions/v1/submit-suggestion';
// ----------------

(function () {
  var form = document.querySelector('.suggest-form');
  var status = form.querySelector('.form-status');
  var button = form.querySelector('button[type="submit"]');
  var done = document.querySelector('.form-done');
  var idleLabel = button.textContent;
  var params = new URLSearchParams(location.search);

  // Prefill from ?audience= and ?q= (topic) links.
  var audience = form.elements.audience;
  if (audience && ['pm', 'job-seekers', 'other'].indexOf(params.get('audience')) !== -1) {
    audience.value = params.get('audience');
  }
  if (form.elements.topic && params.get('q')) {
    form.elements.topic.value = params.get('q').slice(0, 500);
  }

  function syncOther() {
    form.querySelectorAll('[data-show-when]').forEach(function (block) {
      var rule = block.getAttribute('data-show-when').split('=');
      block.hidden = form.elements[rule[0]].value !== rule[1];
    });
  }
  form.addEventListener('change', syncOther);
  syncOther();

  function say(message) {
    status.textContent = message;
    status.className = 'form-status' + (message ? ' is-error' : '');
  }

  function fail(message) {
    button.disabled = false;
    button.textContent = idleLabel;
    say(message);
  }

  function value(name) {
    var field = form.elements[name];
    return field ? field.value.trim() : '';
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var kind = form.getAttribute('data-kind');
    var body = {
      kind: kind,
      email: value('email'),
      website: value('website'),
      group_other: value('group_other'),
      source: (params.get('src') || '').slice(0, 40)
    };
    if (kind === 'group') {
      body.group = value('group');
      body.wants = value('wants');
      body.consent = form.elements.consent.checked;
      if (!body.group) return say('Choose a group.');
      if (body.group === 'other' && !body.group_other) return say('Tell us which group.');
    } else {
      body.audience = value('audience');
      body.topic = value('topic');
      body.why = value('why');
      if (!body.audience) return say('Choose an audience.');
      if (body.audience === 'other' && !body.group_other) return say('Tell us which group.');
      if (body.topic.length < 3) return say('Enter a topic or question.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) return say('Enter a valid email address.');

    button.disabled = true;
    button.textContent = 'Sending';
    say('');

    fetch(SUGGEST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
      .then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (data) {
          if (response.ok && data.ok === true) {
            var message = 'Thanks. We have your suggestion.';
            if (kind === 'group') {
              var select = form.elements.group;
              var label = body.group === 'other' ? body.group_other : select.options[select.selectedIndex].text;
              message = "You're on the list for " + label + ". We'll email you when a study opens.";
            }
            form.hidden = true;
            done.querySelector('h2').textContent = message;
            done.hidden = false;
            done.focus();
          } else if (response.status === 429) {
            fail('Too many submissions right now. Try again later, or email jkim@discoverfirst.co.');
          } else {
            fail('We could not save that. Try again, or email jkim@discoverfirst.co.');
          }
        });
      })
      .catch(function () {
        fail('We could not save that. Check your connection, or email jkim@discoverfirst.co.');
      });
  });
})();
