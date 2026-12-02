'use strict';

/* =====================================================================
   SISTEMA DE ELETIVAS ESCOLARES
   Os dados ficam salvos no navegador (localStorage).
   ===================================================================== */

const KEY = 'eletivas_dados_v1';
const PASS_KEY = 'eletivas_senha_v1';
const SESSION_KEY = 'eletivas_sessao_prof';
const DEFAULT_PASS = 'professor123';
const DIAS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/* ---------- utilidades ---------- */
const $ = (sel) => document.querySelector(sel);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const limpar = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const chave = (s) => limpar(s).toLowerCase();

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

let toastTimer;
function toast(msg, tipo) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show ' + (tipo || '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 3200);
}

/* ---------- dados ---------- */
function dadosIniciais() {
  return {
    settings: { multi: false },
    electives: [
      {
        id: uid(), name: 'Robótica com Arduino', teacher: 'Prof. Carlos',
        description: 'Montagem de circuitos e programação de pequenos robôs.',
        day: 'Terça-feira', time: '14:00 - 15:30', room: 'Laboratório de Informática',
        vacancies: 20, enrollments: []
      },
      {
        id: uid(), name: 'Teatro e Expressão', teacher: 'Profa. Marina',
        description: 'Jogos teatrais, improvisação e montagem de uma peça curta.',
        day: 'Quinta-feira', time: '14:00 - 15:30', room: 'Auditório',
        vacancies: 25, enrollments: []
      }
    ]
  };
}

function carregar() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.electives)) {
        d.settings = d.settings || { multi: false };
        return d;
      }
    }
  } catch (e) { /* dados corrompidos: recomeça */ }
  const novo = dadosIniciais();
  localStorage.setItem(KEY, JSON.stringify(novo));
  return novo;
}

let data = carregar();

function salvar() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

const getEletiva = (id) => data.electives.find((e) => e.id === id);
const vagasLivres = (e) => e.vacancies - e.enrollments.length;
const getSenha = () => localStorage.getItem(PASS_KEY) || DEFAULT_PASS;
const logado = () => sessionStorage.getItem(SESSION_KEY) === '1';

/* ---------- navegação ---------- */
function mostrarView(nome) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.view === nome));
  $('#view-aluno').classList.toggle('hidden', nome !== 'aluno');
  $('#view-prof').classList.toggle('hidden', nome !== 'prof');
  if (nome === 'aluno') renderAluno(); else renderProf();
}

document.querySelectorAll('.tab').forEach((b) => {
  b.addEventListener('click', () => mostrarView(b.dataset.view));
});

/* fecha modais */
document.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-close]')) {
    const dlg = ev.target.closest('dialog');
    if (dlg) dlg.close();
  }
});

/* =====================================================================
   ÁREA DO ALUNO
   ===================================================================== */
function renderAluno() {
  const box = $('#lista-eletivas');
  if (!data.electives.length) {
    box.innerHTML = '<div class="empty">Nenhuma eletiva disponível no momento.</div>';
    return;
  }
  box.innerHTML = data.electives.map((e) => {
    const livres = vagasLivres(e);
    const cls = livres <= 0 ? 'full' : (livres <= 3 ? 'low' : '');
    const txt = livres <= 0 ? 'Vagas esgotadas' : `${livres} ${livres === 1 ? 'vaga' : 'vagas'}`;
    return `
      <article class="card">
        <span class="badge ${cls}">${txt}</span>
        <h3>${esc(e.name)}</h3>
        <p class="meta">👩‍🏫 ${esc(e.teacher)}</p>
        <p class="meta">🕒 ${esc(e.day)} · ${esc(e.time)}</p>
        ${e.room ? `<p class="meta">📍 ${esc(e.room)}</p>` : ''}
        ${e.description ? `<p>${esc(e.description)}</p>` : ''}
        <div class="spacer"></div>
        <button class="btn primary" data-inscrever="${e.id}" ${livres <= 0 ? 'disabled' : ''}>Inscrever-se</button>
      </article>`;
  }).join('');
}

$('#lista-eletivas').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-inscrever]');
  if (!btn) return;
  const e = getEletiva(btn.dataset.inscrever);
  if (!e) return;
  $('#insc-titulo').textContent = `${e.name} — ${e.day}, ${e.time}`;
  $('#form-inscricao').dataset.id = e.id;
  $('#form-inscricao').reset();
  $('#dlg-inscricao').showModal();
  $('#insc-nome').focus();
});

$('#form-inscricao').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const e = getEletiva(ev.currentTarget.dataset.id);
  const nome = limpar($('#insc-nome').value);
  const turma = limpar($('#insc-turma').value);

  if (!e) return toast('Eletiva não encontrada.', 'error');
  if (nome.length < 3 || !turma) return toast('Preencha nome e turma.', 'error');
  if (vagasLivres(e) <= 0) {
    $('#dlg-inscricao').close();
    renderAluno();
    return toast('Desculpe, as vagas acabaram.', 'error');
  }

  const k = chave(nome) + '|' + chave(turma);

  if (e.enrollments.some((i) => chave(i.name) + '|' + chave(i.turma) === k)) {
    return toast('Você já está inscrito(a) nesta eletiva.', 'error');
  }
  if (!data.settings.multi) {
    const outra = data.electives.find((x) => x.enrollments.some((i) => chave(i.name) + '|' + chave(i.turma) === k));
    if (outra) {
      return toast(`Você já está inscrito(a) em “${outra.name}”. Cancele antes para trocar.`, 'error');
    }
  }

  e.enrollments.push({ id: uid(), name: nome, turma: turma, date: new Date().toISOString() });
  salvar();
  $('#dlg-inscricao').close();
  renderAluno();
  toast('Inscrição realizada com sucesso! ✅', 'ok');
});

$('#form-cancelar').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const k = chave($('#cancel-nome').value) + '|' + chave($('#cancel-turma').value);
  const achadas = [];
  data.electives.forEach((e) => {
    e.enrollments.forEach((i) => {
      if (chave(i.name) + '|' + chave(i.turma) === k) achadas.push({ e, i });
    });
  });
  if (!achadas.length) return toast('Nenhuma inscrição encontrada com esses dados.', 'error');

  const nomes = achadas.map((a) => a.e.name).join(', ');
  if (!confirm(`Cancelar inscrição em: ${nomes}?`)) return;

  achadas.forEach(({ e, i }) => {
    e.enrollments = e.enrollments.filter((x) => x.id !== i.id);
  });
  salvar();
  ev.target.reset();
  renderAluno();
  toast('Inscrição cancelada.', 'ok');
});

/* =====================================================================
   ÁREA DO PROFESSOR
   ===================================================================== */
function renderProf() {
  const ok = logado();
  $('#login-box').classList.toggle('hidden', ok);
  $('#painel').classList.toggle('hidden', !ok);
  if (!ok) return;

  $('#cfg-multi').checked = !!data.settings.multi;
  const tbody = $('#tabela tbody');

  if (!data.electives.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center;padding:26px">Nenhuma eletiva cadastrada. Clique em “+ Nova eletiva”.</td></tr>';
    return;
  }

  tbody.innerHTML = data.electives.map((e) => `
    <tr>
      <td><strong>${esc(e.name)}</strong></td>
      <td>${esc(e.teacher)}</td>
      <td>${esc(e.day)}<br><span class="muted small">${esc(e.time)}</span></td>
      <td>${esc(e.room) || '—'}</td>
      <td>${e.enrollments.length} / ${e.vacancies}</td>
      <td class="acoes">
        <button class="btn sm" data-acao="inscritos" data-id="${e.id}">Inscritos</button>
        <button class="btn sm" data-acao="editar" data-id="${e.id}">Editar</button>
        <button class="btn sm danger" data-acao="excluir" data-id="${e.id}">Excluir</button>
      </td>
    </tr>`).join('');
}

/* login */
$('#form-login').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if ($('#login-senha').value === getSenha()) {
    sessionStorage.setItem(SESSION_KEY, '1');
    ev.target.reset();
    renderProf();
  } else {
    toast('Senha incorreta.', 'error');
  }
});

$('#btn-sair').addEventListener('click', () => {
  sessionStorage.removeItem(SESSION_KEY);
  renderProf();
});

/* tabela: ações */
$('#tabela').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-acao]');
  if (!btn) return;
  const e = getEletiva(btn.dataset.id);
  if (!e) return;

  if (btn.dataset.acao === 'editar') abrirFormEletiva(e);
  if (btn.dataset.acao === 'inscritos') abrirInscritos(e);
  if (btn.dataset.acao === 'excluir') {
    const n = e.enrollments.length;
    const aviso = n
      ? `Excluir “${e.name}”? Os ${n} aluno(s) inscrito(s) também serão removidos.`
      : `Excluir “${e.name}”?`;
    if (confirm(aviso)) {
      data.electives = data.electives.filter((x) => x.id !== e.id);
      salvar();
      renderProf();
      toast('Eletiva excluída.', 'ok');
    }
  }
});

/* criar / editar eletiva */
$('#el-dia').innerHTML = DIAS.map((d) => `<option>${d}</option>`).join('');

function abrirFormEletiva(e) {
  $('#form-eletiva').reset();
  $('#eletiva-titulo').textContent = e ? 'Editar eletiva' : 'Nova eletiva';
  $('#el-id').value = e ? e.id : '';
  if (e) {
    $('#el-nome').value = e.name;
    $('#el-prof').value = e.teacher;
    $('#el-desc').value = e.description || '';
    $('#el-dia').value = e.day;
    $('#el-hora').value = e.time;
    $('#el-sala').value = e.room || '';
    $('#el-vagas').value = e.vacancies;
  }
  $('#dlg-eletiva').showModal();
  $('#el-nome').focus();
}

$('#btn-nova').addEventListener('click', () => abrirFormEletiva(null));

$('#form-eletiva').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const id = $('#el-id').value;
  const vagas = parseInt($('#el-vagas').value, 10);
  const campos = {
    name: limpar($('#el-nome').value),
    teacher: limpar($('#el-prof').value),
    description: limpar($('#el-desc').value),
    day: $('#el-dia').value,
    time: limpar($('#el-hora').value),
    room: limpar($('#el-sala').value),
    vacancies: vagas
  };

  if (!campos.name || !campos.teacher || !campos.time) return toast('Preencha os campos obrigatórios.', 'error');
  if (!(vagas >= 1)) return toast('Informe um número de vagas válido.', 'error');

  if (id) {
    const e = getEletiva(id);
    if (!e) return;
    if (vagas < e.enrollments.length) {
      return toast(`Já existem ${e.enrollments.length} inscritos. Vagas não podem ser menos que isso.`, 'error');
    }
    Object.assign(e, campos);
    toast('Eletiva atualizada.', 'ok');
  } else {
    data.electives.push(Object.assign({ id: uid(), enrollments: [] }, campos));
    toast('Eletiva criada.', 'ok');
  }
  salvar();
  $('#dlg-eletiva').close();
  renderProf();
});

/* inscritos */
let eletivaAberta = null;

function abrirInscritos(e) {
  eletivaAberta = e.id;
  desenharInscritos();
  $('#dlg-inscritos').showModal();
}

function desenharInscritos() {
  const e = getEletiva(eletivaAberta);
  if (!e) return;
  $('#inscritos-titulo').textContent = `Inscritos — ${e.name} (${e.enrollments.length}/${e.vacancies})`;
  const tbody = $('#tabela-inscritos tbody');
  if (!e.enrollments.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center;padding:22px">Nenhum aluno inscrito ainda.</td></tr>';
    return;
  }
  const lista = e.enrollments.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  tbody.innerHTML = lista.map((i, n) => `
    <tr>
      <td>${n + 1}</td>
      <td>${esc(i.name)}</td>
      <td>${esc(i.turma)}</td>
      <td>${new Date(i.date).toLocaleString('pt-BR')}</td>
      <td><button class="btn sm danger" data-remover="${i.id}">Remover</button></td>
    </tr>`).join('');
}

$('#tabela-inscritos').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-remover]');
  if (!btn) return;
  const e = getEletiva(eletivaAberta);
  if (!e) return;
  const al = e.enrollments.find((i) => i.id === btn.dataset.remover);
  if (!al || !confirm(`Remover ${al.name} (${al.turma}) desta eletiva?`)) return;
  e.enrollments = e.enrollments.filter((i) => i.id !== al.id);
  salvar();
  desenharInscritos();
  renderProf();
});

$('#dlg-inscritos').addEventListener('close', () => { eletivaAberta = null; });

function baixar(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('#btn-csv').addEventListener('click', () => {
  const e = getEletiva(eletivaAberta);
  if (!e) return;
  const cel = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const linhas = [['Nome', 'Turma', 'Data da inscrição'].map(cel).join(';')];
  e.enrollments
    .slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .forEach((i) => linhas.push([i.name, i.turma, new Date(i.date).toLocaleString('pt-BR')].map(cel).join(';')));
  const nomeArq = 'inscritos-' + e.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.csv';
  baixar(nomeArq, '\ufeff' + linhas.join('\r\n'), 'text/csv;charset=utf-8');
});

/* configurações */
$('#cfg-multi').addEventListener('change', (ev) => {
  data.settings.multi = ev.target.checked;
  salvar();
  toast('Configuração salva.', 'ok');
});

$('#form-senha').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const nova = $('#nova-senha').value;
  if (nova.length < 4) return toast('A senha precisa ter ao menos 4 caracteres.', 'error');
  localStorage.setItem(PASS_KEY, nova);
  ev.target.reset();
  toast('Senha alterada.', 'ok');
});

$('#btn-backup').addEventListener('click', () => {
  const dia = new Date().toISOString().slice(0, 10);
  baixar(`backup-eletivas-${dia}.json`, JSON.stringify(data, null, 2), 'application/json');
});

$('#file-restore').addEventListener('change', (ev) => {
  const arq = ev.target.files[0];
  if (!arq) return;
  const leitor = new FileReader();
  leitor.onload = () => {
    try {
      const d = JSON.parse(leitor.result);
      if (!d || !Array.isArray(d.electives)) throw new Error('formato');
      d.electives.forEach((e) => {
        if (!e.id || !e.name || !Array.isArray(e.enrollments)) throw new Error('formato');
      });
      if (!confirm('Isso substituirá todos os dados atuais pelos do backup. Continuar?')) return;
      d.settings = d.settings || { multi: false };
      data = d;
      salvar();
      renderProf();
      toast('Backup restaurado.', 'ok');
    } catch (err) {
      toast('Arquivo de backup inválido.', 'error');
    }
  };
  leitor.readAsText(arq);
  ev.target.value = '';
});

/* ---------- início ---------- */
mostrarView('aluno');
