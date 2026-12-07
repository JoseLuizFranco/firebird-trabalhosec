// Gera slides/Grupo5_Firebird_Seguranca.pptx
// Uso: NODE_PATH=<node_modules com pptxgenjs> node ferramentas/gerar_slides.js
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const RAIZ = path.resolve(__dirname, "..");
const PR = (f) => path.join(RAIZ, "evidencias", "prints", f);
const OUT = path.join(RAIZ, "slides", "Grupo5_Firebird_Seguranca.pptx");

// ---------- Tema: "brasa" (Firebird = pássaro de fogo) ----------
const THEME = {
  name: "Firebird Brasa",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1C1F26", lt1: "FFFFFF", dk2: "2A2F3A", lt2: "F3F4F6",
    accent1: "E4572E", accent2: "F2A541", accent3: "2E8B57", accent4: "C0392B",
    accent5: "4A6FA5", accent6: "7A8291", hlink: "E4572E", folHlink: "B5482A",
  },
};
const H = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.author = "Grupo 5";
pres.title = "Segurança Avançada em SGBDs - Firebird 5.0";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const W = 13.333, HH = 7.5;

// ---------- Layouts ----------
pres.defineSlideMaster({
  title: "CAPA", background: { color: H.dk1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.1, w: 9.6, h: 1.8, fontSize: 40, bold: true, color: C.background1, valign: "bottom", align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.1, w: 11.0, h: 2.2, fontSize: 18, color: C.accent2, valign: "top", align: "left" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "SECAO", background: { color: H.dk2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 2.6, y: 1.6, w: 10, h: 2.2, fontSize: 36, bold: true, color: C.background1, valign: "bottom", align: "left" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 2.6, y: 3.95, w: 10, h: 1.0, fontSize: 18, color: C.accent2, valign: "top", align: "left" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTEUDO", background: { color: H.lt1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontSize: 28, bold: true, color: C.text1, valign: "middle", align: "left" }, text: "" } },
    { text: { text: "Grupo 5 · Firebird 5.0 · Segurança em SGBDs", options: { x: 0.6, y: 7.05, w: 7, h: 0.3, fontSize: 10, color: C.accent6 } } },
  ],
  slideNumber: { x: 12.2, y: 7.05, w: 0.6, h: 0.3, fontSize: 10, color: C.accent6, align: "right" },
});

// ---------- helpers ----------
function pngSize(f) {
  const b = fs.readFileSync(f);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function img(slide, file, x, y, w, h, name) {
  const s = pngSize(PR(file));
  const r = Math.min(w / s.w, h / s.h);
  const iw = s.w * r, ih = s.h * r;
  const ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
  slide.addImage({ path: PR(file), x: ix, y: iy, w: iw, h: ih, altText: "Captura da saída real: " + file, objectName: name || file,
    shadow: { type: "outer", color: "000000", opacity: 0.25, blur: 6, offset: 2, angle: 90 } });
}
function txt(slide, t, o) { slide.addText(t, Object.assign({ isTextBox: true, fontFace: THEME.bodyFontFace, color: C.text1, fontSize: 15, valign: "top", margin: 0.05 }, o)); }
function bullets(slide, items, o) {
  const arr = items.map((it, i) => {
    const runs = typeof it === "string" ? [{ text: it }] : it;
    return runs.map((r, j) => ({ text: r.text, options: Object.assign({ bullet: j === 0 ? { indent: 16 } : undefined, breakLine: j === runs.length - 1 && i < items.length - 1, paraSpaceAfter: 6 }, r.options || {}) }));
  }).flat();
  slide.addText(arr, Object.assign({ isTextBox: true, fontSize: 15, color: C.text1, valign: "top", margin: 0.05 }, o));
}
function chip(slide, label, x, y, w, fill, color, name) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.38, rectRadius: 0.08, fill: { color: fill }, line: { type: "none" }, objectName: name || ("chip " + label) });
  slide.addText(label, { isTextBox: true, x, y, w, h: 0.38, fontSize: 12, bold: true, color, align: "center", valign: "middle", margin: 0 });
}
function card(slide, x, y, w, h, title, body, opts = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: opts.fill || H.lt2 }, line: { type: "none" }, objectName: "card " + title });
  if (opts.badge) {
    slide.addShape(pres.shapes.OVAL, { x: x + 0.2, y: y + 0.2, w: 0.5, h: 0.5, fill: { color: opts.badgeColor || H.accent1 }, line: { type: "none" }, objectName: "badge " + title });
    slide.addText(opts.badge, { isTextBox: true, x: x + 0.2, y: y + 0.2, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0 });
  }
  const tx = opts.badge ? x + 0.85 : x + 0.25;
  slide.addText(title, { isTextBox: true, x: tx, y: y + 0.18, w: w - (tx - x) - 0.2, h: 0.55, fontSize: opts.titleSize || 17, bold: true, color: opts.titleColor || C.text1, valign: "middle", margin: 0, fontFace: THEME.headFontFace });
  if (body) {
    if (Array.isArray(body)) bullets(slide, body, { x: x + 0.25, y: y + 0.8, w: w - 0.45, h: h - 0.95, fontSize: opts.bodySize || 14 });
    else txt(slide, body, { x: x + 0.25, y: y + 0.8, w: w - 0.45, h: h - 0.95, fontSize: opts.bodySize || 14, color: opts.bodyColor || C.text1 });
  }
}
function titulo(slide, t) { slide.addText(t, { placeholder: "title" }); }
function secao(title, sub, letra) {
  pres.addSection({ title: SEC });
  const s = pres.addSlide({ masterName: "SECAO", sectionTitle: SEC });
  s.addShape(pres.shapes.OVAL, { x: 0.9, y: 3.0, w: 1.3, h: 1.3, fill: { color: H.accent1 }, line: { type: "none" }, objectName: "marcador seção" });
  s.addText(letra, { isTextBox: true, x: 0.9, y: 3.0, w: 1.3, h: 1.3, fontSize: 40, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, fontFace: THEME.headFontFace });
  s.addText(title, { placeholder: "title" });
  s.addText(sub, { placeholder: "body" });
  return s;
}
let SEC = "Abertura";
function conteudo(t) { const s = pres.addSlide({ masterName: "CONTEUDO", sectionTitle: SEC }); titulo(s, t); return s; }

// =====================================================================
// 1. CAPA
pres.addSection({ title: "Abertura" });
let s = pres.addSlide({ masterName: "CAPA", sectionTitle: "Abertura" });
s.addShape(pres.shapes.OVAL, { x: 10.6, y: 0.6, w: 2.0, h: 2.0, fill: { color: H.accent1 }, line: { type: "none" }, objectName: "sol" });
s.addShape(pres.shapes.OVAL, { x: 11.35, y: 0.25, w: 1.2, h: 1.2, fill: { color: H.accent2 }, line: { type: "none" }, objectName: "brasa" });
chip(s, "GRUPO 5", 0.8, 1.6, 1.5, H.accent1, C.background1);
s.addText("Segurança Avançada em SGBDs: Firebird 5.0", { placeholder: "title" });
s.addText("Análise dos mecanismos de segurança com demonstrações práticas no banco Portal B2B\nTópicos de Bancos de Dados · Firebird 5.0.4.1812 (SuperServer, Linux/Docker)", { placeholder: "body" });
s.addNotes("Abertura (1 min). Apresentar o grupo e o tema: o Grupo 5 pesquisou o Firebird 5.0. Explicar que tudo que será mostrado foi executado de verdade em um servidor Firebird 5.0.4 rodando em Docker, sobre o banco Portal B2B. Os prints são recortes das saídas reais, e os scripts estão na pasta scripts.");

// 2. AGENDA
s = conteudo("O que vamos mostrar");
const ag = [
  ["A", "Autenticação", "SRP-256, plugins, usuários e senhas"], ["B", "Autorização", "GRANT/REVOKE, roles, menor privilégio"], ["C", "Objetos e linhas", "views, colunas, RLS alternativo"],
  ["D", "Criptografia", "canal, TDE, AES, hash e RSA"], ["E", "Auditoria", "trace de sistema, MON$, triggers"], ["F", "Procedures", "DEFINER/INVOKER e SQL Injection"],
  ["G", "Transações e backup", "ACID, MVCC, crash e gbak"], ["★", "Comparativo", "Firebird x 4 SGBDs e conclusões"],
];
ag.forEach(([l, t, d], i) => {
  const col = i % 4, row = Math.floor(i / 4);
  const x = 0.6 + col * 3.07, y = 1.6 + row * 2.45;
  card(s, x, y, 2.85, 2.15, t, d, { badge: l, badgeColor: l === "★" ? H.dk2 : H.accent1, titleSize: 17, bodySize: 14, bodyColor: C.accent6 });
});
txt(s, "8 demonstrações práticas · 29 prints de execuções reais · 20+ scripts reproduzíveis", { x: 0.6, y: 6.55, w: 12, h: 0.4, fontSize: 14, color: C.accent6, italic: true });
s.addNotes("Agenda (1 min). Seguimos exatamente os 7 tópicos do enunciado, de A até G. Em cada tópico: conceito, como o Firebird implementa e a demonstração com o resultado. No final, a análise comparativa com PostgreSQL, MySQL, SQL Server e Oracle e as limitações que encontramos nos testes.");

// 3. AMBIENTE
s = conteudo("Ambiente de laboratório e o banco Portal B2B");
const tabelas = [
  ["EMPRESAS", 0.7, 1.55], ["CONTATOS", 0.7, 3.3], ["DADOS_BANCARIOS", 0.7, 5.05],
  ["PEDIDOS", 3.6, 1.55], ["ITENS_PEDIDO", 3.6, 3.3], ["PRODUTOS", 3.6, 5.05],
];
const tabDesc = { EMPRESAS: "cliente/fornecedor\nLOGIN_PORTAL", CONTATOS: "nome, e-mail, CPF\n(dados pessoais)", DADOS_BANCARIOS: "conta AES-256\n+ hash SHA-256", PEDIDOS: "status, valor\nCRIADO_POR", ITENS_PEDIDO: "qtd, preço", PRODUTOS: "preço, CUSTO\n(confidencial)" };
s.addShape(pres.shapes.LINE, { x: 2.95, y: 2.0, w: 0.65, h: 0, line: { color: H.accent6, width: 1.5 }, objectName: "rel emp-ped" });
s.addShape(pres.shapes.LINE, { x: 1.82, y: 2.5, w: 0, h: 0.8, line: { color: H.accent6, width: 1.5 }, objectName: "rel emp-cont" });
s.addShape(pres.shapes.LINE, { x: 1.82, y: 4.25, w: 0, h: 0.8, line: { color: H.accent6, width: 1.5 }, objectName: "rel emp-banco" });
s.addShape(pres.shapes.LINE, { x: 4.72, y: 2.5, w: 0, h: 0.8, line: { color: H.accent6, width: 1.5 }, objectName: "rel ped-itens" });
s.addShape(pres.shapes.LINE, { x: 4.72, y: 4.25, w: 0, h: 0.8, line: { color: H.accent6, width: 1.5 }, objectName: "rel itens-prod" });
tabelas.forEach(([n, x, y]) => {
  const sens = ["CONTATOS", "DADOS_BANCARIOS", "PRODUTOS"].includes(n);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 2.25, h: 0.95, rectRadius: 0.08, fill: { color: sens ? "FDE8E1" : H.lt2 }, line: { color: sens ? H.accent1 : "D5D8DE", width: 1 }, objectName: "tabela " + n });
  s.addText([{ text: n, options: { bold: true, fontSize: 12, breakLine: true } }, { text: tabDesc[n], options: { fontSize: 10, color: C.accent6 } }], { isTextBox: true, x, y: y + 0.05, w: 2.25, h: 0.85, align: "center", valign: "middle", margin: 0 });
});
txt(s, "em vermelho: tabelas com dados sensíveis", { x: 0.7, y: 6.15, w: 5.2, h: 0.3, fontSize: 11, color: C.accent1, italic: true });
card(s, 6.5, 1.55, 6.2, 2.4, "Servidor (docker compose)", [
  "firebirdsql/firebird:5 → LI-V5.0.4.1812",
  "AuthServer = Srp256 (sem Legacy_Auth)",
  "WireCrypt = Required (ChaCha64)",
  "AuditTraceConfigFile = fbaudit.conf",
], { bodySize: 14 });
card(s, 6.5, 4.15, 6.2, 2.3, "Atores (usuários e roles)", [
  "ANA_GERENTE → R_GERENTE (+ R_FINANCEIRO)",
  "BRUNO_VENDAS → R_VENDEDOR · CARLOS_ANALISTA → R_ANALISTA",
  "CLI_ALFA / CLI_BETA → R_PORTAL_CLIENTE",
  "DIANA_AUDITORA → R_AUDITOR · INTRUSO → nenhuma",
], { bodySize: 14 });
s.addNotes("Ambiente (1,5 min). O Portal B2B conecta clientes (supermercados) e fornecedores (indústrias). Criamos 6 tabelas de negócio. Em vermelho estão as que guardam dado sensível: CPF dos contatos, conta bancária e o custo dos produtos (que revela a margem do fornecedor). O servidor foi endurecido: só aceita SRP-256, exige canal criptografado e liga a auditoria de sistema. Os personagens representam perfis reais: gerente, vendedor, analista de BI, clientes do portal, auditora e um intruso.");

// 4. ARQUITETURA
s = conteudo("Como o Firebird protege uma conexão, camada a camada");
const camadas = [
  ["1", "Rede", "WireCrypt: canal cifrado com ChaCha64 (ou ARC4); chave derivada da sessão SRP", H.accent5],
  ["2", "Autenticação", "Plugins Srp256 / Srp / Win_Sspi / Legacy_Auth; usuários em security5.fdb", H.accent1],
  ["3", "Conexão", "Trigger ON CONNECT, mapeamentos (CREATE MAPPING), papéis DEFAULT ativados", H.accent2],
  ["4", "Autorização", "GRANT por objeto, coluna, role, privilégios DDL e de SISTEMA", H.accent3],
  ["5", "Execução", "SQL SECURITY DEFINER/INVOKER, GRANT a objetos (TO PROCEDURE/TRIGGER)", H.accent4],
  ["6", "Registro", "Trace/Audit em arquivo, tabelas MON$, triggers de auditoria", H.dk2],
];
camadas.forEach(([n, t, d, cor], i) => {
  const y = 1.45 + i * 0.9;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6 + i * 0.25, y, w: 12.1 - i * 0.5, h: 0.75, rectRadius: 0.08, fill: { color: cor }, line: { type: "none" }, objectName: "camada " + t });
  s.addText([{ text: n + "  " + t, options: { bold: true, fontSize: 16, color: C.background1 } }], { isTextBox: true, x: 0.85 + i * 0.25, y, w: 2.6, h: 0.75, valign: "middle", margin: 0 });
  s.addText(d, { isTextBox: true, x: 3.5, y, w: 8.9 - i * 0.25, h: 0.75, fontSize: 14, color: C.background1, valign: "middle", margin: 0 });
});
s.addNotes("Arquitetura (1,5 min). Defesa em profundidade: o cliente primeiro negocia criptografia do canal, depois autentica via SRP, que é um protocolo de prova de conhecimento de senha: a senha nunca trafega e o servidor guarda só um verificador. Em seguida o banco executa triggers de conexão, aplica os privilégios (GRANT) e por fim registra tudo no trace/audit. Cada camada será demonstrada.");

// ============ A ============
SEC = "A. Autenticação";
secao("A. Autenticação e gerenciamento de usuários", "SRP, plugins, ciclo de vida do usuário e senhas", "A");
s = conteudo("Autenticação: plugins e gerenciamento de usuários");
card(s, 0.6, 1.45, 4.0, 5.3, "Plugins de autenticação", [
  [{ text: "Srp256 ", options: { bold: true } }, { text: "(padrão FB4+): SRP-6a com SHA-256, senha nunca trafega" }],
  [{ text: "Srp ", options: { bold: true } }, { text: "(SHA-1): compatibilidade com FB3" }],
  [{ text: "Win_Sspi ", options: { bold: true } }, { text: "autenticação integrada Windows/AD" }],
  [{ text: "Legacy_Auth ", options: { bold: true } }, { text: "hash DES do FB 2.x, inseguro: desativado" }],
  [{ text: "CREATE MAPPING ", options: { bold: true } }, { text: "mapeia usuário/grupo do SO ou plugin externo" }],
], { badge: "1", bodySize: 14 });
card(s, 4.8, 1.45, 4.0, 5.3, "Ciclo de vida (SQL)", [
  "CREATE USER ana PASSWORD '…' USING PLUGIN Srp",
  "ALTER USER … PASSWORD / SET TAGS (…)",
  "ALTER USER … INACTIVE (bloqueia login)",
  "DROP USER …",
  "Consulta: SEC$USERS, SEC$USER_ATTRIBUTES",
  "Admin: SYSDBA, RDB$ADMIN ou GRANT ADMIN ROLE",
], { badge: "2", bodySize: 14 });
card(s, 9.0, 1.45, 3.7, 5.3, "Senhas: o que observamos", [
  "Armazena verifier + salt, não a senha",
  "Mesma mensagem p/ usuário inexistente e senha errada",
  "Após 4 falhas seguidas: atraso de 8 s",
  [{ text: "Sem política nativa ", options: { bold: true, color: C.accent1 } }, { text: "de complexidade, expiração ou lockout" }],
], { badge: "3", badgeColor: H.accent4, bodySize: 14 });
s.addNotes("Autenticação (2 min). O Firebird separa autenticação em plugins configurados no firebird.conf. Usamos apenas Srp256. Usuários são criados com SQL padrão e ficam no security5.fdb, não no banco de dados: por isso um mesmo usuário vale para todos os bancos do servidor. Ponto crítico: o Firebird não tem política de senha (tamanho mínimo, expiração, bloqueio de conta). A alternativa é validar na aplicação/AD (Win_Sspi) ou usar um plugin próprio. O que ele tem é um atraso anti força bruta, que medimos.");

s = conteudo("Demo 1: criação de usuários e ataque de força bruta");
img(s, "01_usuarios_sec_users.png", 0.6, 1.4, 6.3, 5.5);
img(s, "23_forca_bruta.png", 7.1, 1.4, 5.6, 2.6);
img(s, "29_intruso_sem_grant_conecta.png", 7.1, 4.2, 5.6, 2.1);
txt(s, "4ª tentativa: +8 s de atraso. Usuário sem GRANT conecta e lê o catálogo (63 tabelas de sistema)", { x: 7.1, y: 6.4, w: 5.6, h: 0.55, fontSize: 12, color: C.accent1, italic: true });
s.addNotes("Demo 1a (2 min). À esquerda: criação dos 7 usuários, atributos personalizados (TAGS) e uma conta INATIVA; a consulta a SEC$USERS mostra o plugin Srp e quem é admin. À direita, em cima: ataque de dicionário em Python, onde a 4ª senha errada levou 8 segundos (proteção nativa). Embaixo, um achado importante: o INTRUSO, sem nenhum GRANT, CONSEGUE conectar no banco e ler o catálogo, porque o Firebird não tem privilégio CONNECT. Corrigimos isso na demo de auditoria com um trigger ON CONNECT.");

// ============ B ============
SEC = "B. Autorização";
secao("B. Autorização e controle de privilégios", "GRANT, REVOKE, roles e menor privilégio", "B");
s = conteudo("Privilégios no Firebird 5");
const privs = [
  ["SELECT / INSERT / DELETE", "tabelas e views"], ["UPDATE (col) / REFERENCES (col)", "também por COLUNA"],
  ["EXECUTE", "procedures, funções, packages"], ["USAGE", "sequences, exceptions, domínios…"],
  ["CREATE / ALTER ANY / DROP ANY", "privilégios de DDL (metadados)"], ["SYSTEM PRIVILEGES", "ex.: MONITOR_ANY_ATTACHMENT (FB4+)"],
];
privs.forEach(([p, d], i) => {
  const x = 0.6 + (i % 2) * 3.35, y = 1.45 + Math.floor(i / 2) * 1.2;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 3.2, h: 1.05, rectRadius: 0.08, fill: { color: H.lt2 }, line: { type: "none" }, objectName: "priv " + p });
  s.addText([{ text: p, options: { bold: true, fontSize: 13, breakLine: true } }, { text: d, options: { fontSize: 12, color: C.accent6 } }], { isTextBox: true, x: x + 0.15, y, w: 2.95, h: 1.05, valign: "middle", margin: 0 });
});
s.addText([
  { text: "-- Papel = conjunto de privilégios de uma função\n", options: { color: "8A93A3" } },
  { text: "CREATE ROLE R_VENDEDOR;\n" },
  { text: "GRANT SELECT, INSERT ON PEDIDOS TO ROLE R_VENDEDOR;\n" },
  { text: "GRANT UPDATE (STATUS) ON PEDIDOS TO ROLE R_VENDEDOR;\n" },
  { text: "GRANT DEFAULT R_VENDEDOR TO USER BRUNO_VENDAS;\n\n" },
  { text: "-- Role com privilégio de sistema (sem ser SYSDBA)\n", options: { color: "8A93A3" } },
  { text: "CREATE ROLE R_AUDITOR SET SYSTEM PRIVILEGES\n  TO MONITOR_ANY_ATTACHMENT, TRACE_ANY_ATTACHMENT;\n\n" },
  { text: "-- Privilégio dado a um OBJETO (típico do Firebird)\n", options: { color: "8A93A3" } },
  { text: "GRANT USAGE ON SEQUENCE SEQ_PEDIDOS TO TRIGGER TBI_PEDIDOS;" },
], { isTextBox: true, x: 7.4, y: 1.45, w: 5.3, h: 3.55, fontFace: "Courier New", fontSize: 11, color: "E6E8EE", fill: { color: H.dk1 }, margin: 0.15, valign: "top", objectName: "codigo grant" });
card(s, 0.6, 5.2, 12.1, 1.6, "Menor privilégio aplicado", "Cada perfil recebe só o necessário: o vendedor altera apenas STATUS, o analista lê views mascaradas, o cliente vê só os próprios pedidos, a auditora lê os logs. Ninguém, além do dono, acessa tabelas sensíveis diretamente. O acesso passa por views e rotinas.", { bodySize: 14, fill: "FDE8E1" });
s.addNotes("Autorização (2 min). Os privilégios do Firebird cobrem dados (SELECT, INSERT, UPDATE, DELETE, REFERENCES), execução (EXECUTE), uso de objetos (USAGE), DDL e, desde o FB4, privilégios de sistema atribuídos a roles. Atenção: privilégio por coluna existe só para UPDATE e REFERENCES; para leitura por coluna usamos views. GRANT DEFAULT faz a role valer automaticamente no login. Um recurso específico do Firebird é conceder privilégios a objetos, como fizemos com a sequence para o trigger.");

s = conteudo("Demos 1 e 2: o que o vendedor pode e o que não pode");
img(s, "03_bruno_permitido.png", 0.5, 1.35, 6.1, 5.55);
img(s, "04_bruno_negado.png", 6.75, 1.35, 6.1, 5.55);
chip(s, "PERMITIDO", 0.6, 6.55, 1.6, H.accent3, C.background1);
chip(s, "NEGADO: SQLSTATE 28000", 6.85, 6.55, 2.8, H.accent4, C.background1);
s.addNotes("Demos 1 e 2 (2,5 min). Conectado como BRUNO_VENDAS. À esquerda o que funciona: a role padrão está ativa, o canal está criptografado, ele lê o catálogo pela view (sem CUSTO), cria pedido e altera o STATUS. À direita o que é bloqueado: DELETE em pedidos, UPDATE do VALOR (só tem privilégio na coluna STATUS), leitura de PRODUTOS, DADOS_BANCARIOS e CONTATOS. Todos retornam SQLSTATE 28000 'no permission' e informam o usuário efetivo.");

s = conteudo("Demo 2: DDL, autoconcessão e troca de papel barradas");
img(s, "05_bruno_negado_ddl_escalada.png", 0.5, 1.35, 7.2, 5.6);
card(s, 8.0, 1.4, 4.75, 1.65, "Escalada de privilégio", "GRANT para si mesmo falha: Bruno não tem WITH GRANT OPTION", { badge: "1", badgeColor: H.accent4, bodySize: 13 });
card(s, 8.0, 3.2, 4.75, 1.65, "Troca de papel", "SET ROLE R_GERENTE é recusado: a role não foi concedida a ele", { badge: "2", badgeColor: H.accent4, bodySize: 13 });
card(s, 8.0, 5.0, 4.75, 1.65, "DDL e usuários", "CREATE TABLE, DROP TABLE e CREATE USER exigem privilégios de metadados ou de admin", { badge: "3", badgeColor: H.accent4, bodySize: 13 });
s.addNotes("Demo 2 continuação (1,5 min). Tentativas típicas de um usuário mal-intencionado: criar ou apagar tabelas, conceder a si mesmo um privilégio, ativar a role de gerente e criar um usuário. Todas falham. Isso mostra que o controle não é só sobre DML, mas também sobre metadados e sobre a própria administração de privilégios.");

// ============ C ============
SEC = "C. Objetos e linhas";
secao("C. Segurança em nível de objeto, coluna e linha", "Views, funções DEFINER e WITH CHECK OPTION", "C");
s = conteudo("Sem RLS nativo: a alternativa que implementamos");
const passos = [
  ["FN_MINHA_EMPRESA()", "função SQL SECURITY DEFINER: descobre a empresa do CURRENT_USER"],
  ["V_MEUS_PEDIDOS", "view filtrada pela função + WITH CHECK OPTION"],
  ["GRANT só na view", "o cliente nunca recebe privilégio na tabela PEDIDOS"],
  ["V_CONTATOS_MASCARADOS", "CPF ***.456.***-** e e-mail ma*****@… para o BI"],
];
passos.forEach(([t, d], i) => {
  const y = 1.45 + i * 1.3;
  s.addShape(pres.shapes.OVAL, { x: 0.6, y: y + 0.1, w: 0.75, h: 0.75, fill: { color: H.accent1 }, line: { type: "none" }, objectName: "passo " + (i + 1) });
  s.addText(String(i + 1), { isTextBox: true, x: 0.6, y: y + 0.1, w: 0.75, h: 0.75, fontSize: 20, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0 });
  s.addText([{ text: t, options: { bold: true, fontSize: 16, breakLine: true, fontFace: "Courier New" } }, { text: d, options: { fontSize: 14, color: C.accent6 } }], { isTextBox: true, x: 1.55, y, w: 5.3, h: 1.0, valign: "middle", margin: 0 });
});
card(s, 7.2, 1.45, 5.5, 2.4, "Limitações encontradas no FB 5", [
  "Não há CREATE POLICY (PostgreSQL) nem VPD (Oracle)",
  "GRANT SELECT(coluna) não existe: usar views",
  "WITH CHECK OPTION não aceita subconsulta: por isso o filtro foi para uma função",
], { bodySize: 13, fill: "FDE8E1" });
card(s, 7.2, 4.05, 5.5, 2.75, "Armadilha evitada", [
  "Guardar a empresa em RDB$SET_CONTEXT('USER_SESSION') é INSEGURO: o próprio usuário pode reescrever essa variável",
  "Usar CURRENT_USER (definido pela autenticação) é confiável",
], { bodySize: 13 });
s.addNotes("Nível de linha (2 min). O Firebird não tem RLS nativo. Nossa alternativa: uma função DEFINER que descobre qual empresa pertence ao usuário logado; uma view que só retorna os pedidos dessa empresa, com WITH CHECK OPTION para impedir gravação fora do escopo; e GRANT somente na view. Uma limitação real: o Firebird recusa subconsulta em view WITH CHECK OPTION (testamos), e por isso o filtro foi encapsulado na função. Também mostramos uma armadilha: variáveis de contexto de sessão podem ser alteradas pelo próprio usuário, então não servem como base de segurança.");

s = conteudo("Demo 3: mesma consulta, outro usuário, outras linhas");
img(s, "06_rls_cli_alfa.png", 0.5, 1.35, 6.0, 5.6);
img(s, "07_rls_cli_beta.png", 6.75, 1.35, 6.0, 2.2);
img(s, "08_mascaramento_carlos.png", 6.75, 3.75, 6.0, 3.2);
s.addNotes("Demo 3 (2,5 min). CLI_ALFA executa SELECT na view e vê apenas os pedidos 1, 2 e 5 (empresa 1). CLI_BETA executa o MESMO comando e vê os pedidos 3 e 4. Acesso direto à tabela é negado. Quando o Alfa tenta criar um pedido em nome da Beta, o WITH CHECK OPTION bloqueia; para a própria empresa, funciona. Embaixo, à direita: o analista Carlos vê os contatos mascarados e totais agregados, mas não o CPF real nem o CUSTO.");

// ============ D ============
SEC = "D. Criptografia";
secao("D. Criptografia e proteção dos dados", "Canal, arquivo, colunas e assinatura digital", "D");
s = conteudo("Criptografia: o que o Firebird 5 oferece");
const cri = [
  ["Canal cliente-servidor", "WireCrypt Required/Enabled/Disabled. Plugins ChaCha64, ChaCha (FB4+) e Arc4. Não é TLS: para TLS/certificados, usar túnel (stunnel/VPN/SSH)", H.accent5],
  ["Arquivo .fdb (TDE)", "Infraestrutura nativa (ALTER DATABASE ENCRYPT WITH plugin), mas o plugin de produção é de terceiros. Alternativa: LUKS/BitLocker no volume", H.accent1],
  ["Colunas", "ENCRYPT/DECRYPT (AES, ChaCha20, Salsa20, Twofish…), CRYPT_HASH (SHA-256/512), GEN_UUID para IV", H.accent3],
  ["Integridade", "RSA_PRIVATE / RSA_PUBLIC / RSA_SIGN_HASH / RSA_VERIFY_HASH: assinatura digital no SQL", H.accent2],
];
cri.forEach(([t, d, cor], i) => {
  const x = 0.6 + (i % 2) * 6.15, y = 1.45 + Math.floor(i / 2) * 2.7;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 5.95, h: 2.5, rectRadius: 0.1, fill: { color: H.lt2 }, line: { type: "none" }, objectName: "cripto " + t });
  s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: y + 0.25, w: 0.55, h: 0.55, fill: { color: cor }, line: { type: "none" }, objectName: "icone " + t });
  s.addText(t, { isTextBox: true, x: x + 0.95, y: y + 0.25, w: 4.8, h: 0.55, fontSize: 18, bold: true, valign: "middle", margin: 0, fontFace: THEME.headFontFace });
  txt(s, d, { x: x + 0.3, y: y + 0.95, w: 5.4, h: 1.45, fontSize: 14 });
});
s.addNotes("Criptografia (2 min). Quatro níveis. 1) Canal: o Firebird tem criptografia de protocolo própria, com a chave derivada da autenticação SRP; não é TLS, então quem precisa de certificado usa túnel. 2) Arquivo: existe a infraestrutura de TDE, mas o Firebird não distribui o plugin; mostraremos o erro. 3) Colunas: funções nativas de cifra e hash desde o FB4. 4) Integridade: assinatura RSA direto no SQL.");

s = conteudo("Demo 4: sniffing de rede com e sem WireCrypt");
img(s, "13_sniffing_wirecrypt.png", 0.5, 1.35, 7.4, 3.6);
img(s, "11_wirecrypt_tde.png", 0.5, 5.05, 7.4, 1.9);
card(s, 8.2, 1.4, 4.55, 2.6, "Disabled: VAZOU", "Com tcpdump, o CPF, o cartão e o próprio comando SQL aparecem em texto claro no pacote", { badge: "!", badgeColor: H.accent4, bodySize: 14 });
card(s, 8.2, 4.2, 4.55, 2.6, "Required: protegido", "O mesmo tráfego vira bytes ilegíveis (ChaCha64). MON$ATTACHMENTS confirma o plugin negociado", { badge: "✓", badgeColor: H.accent3, bodySize: 14 });
s.addNotes("Demo 4a (2 min). Subimos dois servidores de teste, um com WireCrypt Disabled e outro Required, e capturamos os pacotes com tcpdump. Sem criptografia, o CPF, o número de cartão e o comando SELECT aparecem no pacote. Com Required, nada legível. Embaixo: a sessão confirma Srp256 + ChaCha64, e a tentativa de TDE falha porque o plugin não existe na distribuição; essa é a limitação documentada.");

s = conteudo("Demo 4: coluna cifrada com AES-256 e assinatura RSA");
img(s, "09_cripto_aes_hash.png", 0.5, 1.35, 6.4, 5.6);
img(s, "10_cripto_rsa_assinatura.png", 7.05, 1.35, 5.75, 3.3);
img(s, "12_cripto_ana_vs_bruno.png", 7.05, 4.85, 5.75, 2.1);
s.addNotes("Demo 4b (2,5 min). A conta bancária é gravada por uma procedure DEFINER: IV aleatório + AES-256 em modo CTR, mais hash SHA-256 para busca. A chave não fica no banco; a aplicação a informa na sessão. Na tabela fica só o texto cifrado; com a chave errada sai lixo. À direita: cada pedido é assinado com RSA-2048; quando alguém altera o valor do pedido 1 direto na tabela, a verificação vira FALSE. Embaixo: Bruno, sem a role R_FINANCEIRO, não consegue executar a função de leitura.");

// ============ E ============
SEC = "E. Auditoria";
secao("E. Auditoria e monitoramento", "Trace de sistema, MON$ e triggers", "E");
s = conteudo("Três camadas de auditoria implementadas");
const aud = [
  ["Trace / Audit de sistema", "fbaudit.conf, iniciado pelo servidor; grava em arquivo: conexões, SQL, erros, usuário, IP e processo", "Fora do banco: não é apagável via SQL"],
  ["Tabelas MON$", "sessões, transações e comandos em tempo real; com MONITOR_ANY_ATTACHMENT a auditora vê todos", "Também permite derrubar sessões"],
  ["Triggers no banco", "DML (valor antigo → novo), DDL (ANY DDL STATEMENT) e ON CONNECT (lista de permissão)", "Log append-only, gravado como DEFINER"],
];
aud.forEach(([t, d, n], i) => {
  const x = 0.6 + i * 4.1;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.45, w: 3.9, h: 4.0, rectRadius: 0.1, fill: { color: H.lt2 }, line: { type: "none" }, objectName: "aud " + t });
  s.addText(String(i + 1), { isTextBox: true, x: x + 0.25, y: 1.6, w: 1, h: 0.9, fontSize: 44, bold: true, color: C.accent1, margin: 0, fontFace: THEME.headFontFace });
  s.addText(t, { isTextBox: true, x: x + 0.25, y: 2.5, w: 3.45, h: 0.55, fontSize: 18, bold: true, margin: 0, fontFace: THEME.headFontFace });
  txt(s, d, { x: x + 0.25, y: 3.1, w: 3.45, h: 1.5, fontSize: 14 });
  txt(s, n, { x: x + 0.25, y: 4.7, w: 3.45, h: 0.6, fontSize: 13, italic: true, color: C.accent3 });
});
card(s, 0.6, 5.65, 12.1, 1.2, "Achado nos testes (5.0.4)", "Senha errada e conexão recusada pelo ON CONNECT NÃO aparecem no log de trace. Por isso registramos as conexões em LOG_CONEXOES com IN AUTONOMOUS TRANSACTION.", { bodySize: 14, fill: "FDE8E1" });
s.addNotes("Auditoria (2 min). Camada 1: a auditoria de sistema, configurada em arquivo e iniciada junto com o servidor; um usuário não consegue desligá-la por SQL. Camada 2: tabelas de monitoramento. Camada 3: triggers. Um achado prático: nos nossos testes, logins com senha errada não apareceram no arquivo de trace. Para detectar tentativas, criamos um trigger ON CONNECT que grava cada conexão numa transação autônoma, que persiste mesmo quando a conexão é recusada.");

s = conteudo("Demo 5: quem alterou o quê, de onde, e quem foi barrado");
img(s, "14_auditoria_trilha.png", 0.5, 1.35, 7.8, 5.6);
img(s, "15_auditoria_tentativas_apagar.png", 8.45, 1.35, 4.35, 2.75);
img(s, "16_trace_audit_log.png", 8.45, 4.25, 4.35, 2.7);
s.addNotes("Demo 5 (2,5 min). A auditora Diana conecta com a role R_AUDITOR e consulta a trilha: o reajuste de preço e custo, o desconto suspeito de 1500 para 900, o cancelamento e a exclusão, todos com usuário, IP e horário, e também os DDLs. No log de conexões aparece o INTRUSO bloqueado. À direita: a gerente tenta apagar ou forjar registros de auditoria e é bloqueada, e o INTRUSO recebe a exceção do trigger. Embaixo: o arquivo de trace com os erros de permissão do Bruno.");

// ============ F ============
SEC = "F. Procedures";
secao("F. Funções, procedures e execução de comandos", "DEFINER x INVOKER, EXECUTE e SQL Injection", "F");
s = conteudo("SQL SECURITY: com os privilégios de quem?");
card(s, 0.6, 1.45, 3.9, 3.4, "INVOKER (padrão)", "Executa com os privilégios de quem chama. Se o usuário não pode, a rotina também não pode.", { badge: "I", badgeColor: H.accent5, bodySize: 14 });
card(s, 4.7, 1.45, 3.9, 3.4, "DEFINER", "Executa com os privilégios do DONO. Permite acesso controlado: o usuário só faz o que a regra da rotina permite.", { badge: "D", badgeColor: H.accent1, bodySize: 14 });
card(s, 8.8, 1.45, 3.9, 3.4, "GRANT … TO PROCEDURE", "Modelo clássico do Firebird: o privilégio é dado ao objeto, somado aos de quem chama.", { badge: "O", badgeColor: H.accent3, bodySize: 14 });
card(s, 0.6, 5.05, 6.0, 1.8, "Riscos", "Uma DEFINER com SQL dinâmico concatenado executa o código do atacante com os privilégios do dono (SYSDBA). Revise o inventário em RDB$PROCEDURES.RDB$SQL_SECURITY.", { bodySize: 13, fill: "FDE8E1" });
card(s, 6.7, 5.05, 6.0, 1.8, "Prevenção de SQL Injection", "Parâmetros (? no cliente, :param no EXECUTE STATEMENT), SQL estático no PSQL, validação de entrada e menor privilégio da conta da aplicação.", { bodySize: 13 });
s.addNotes("Procedures (2 min). Desde o FB4, cada rotina declara SQL SECURITY. INVOKER usa os privilégios de quem chama. DEFINER usa os do dono e é a base do acesso controlado. O modelo clássico do Firebird é conceder privilégios ao próprio objeto. O risco é combinar DEFINER com SQL montado por concatenação: aí a injeção roda como o dono. Essa é exatamente a próxima demonstração.");

s = conteudo("Demo 6: DEFINER x INVOKER e SQL Injection");
img(s, "17_definer_invoker.png", 0.5, 1.35, 5.4, 5.6);
img(s, "18_sql_injection_procedure.png", 6.05, 1.35, 6.75, 5.6);
s.addNotes("Demo 6 (3 min). À esquerda: Bruno não pode alterar PRODUTOS diretamente; pela procedure DEFINER ele reajusta 5% (dentro da regra) mas é barrado em 50% pela regra de negócio; a versão INVOKER falha por falta de privilégio. À direita: a procedure vulnerável concatena a entrada; com UNION o Bruno extrai o CUSTO sigiloso e os CPFs dos contatos, tabelas a que ele NÃO tem acesso, porque o código roda como o dono. A versão parametrizada trata a mesma entrada como dado e não retorna nada.");

s = conteudo("Demo 6: SQL Injection na aplicação (Python)");
img(s, "19_sql_injection_python.png", 0.5, 1.35, 8.3, 5.6);
card(s, 9.0, 1.4, 3.75, 1.7, "Concatenação", "Tautologia e UNION alteram a lógica e vazam pedidos de todos os clientes", { badge: "✗", badgeColor: H.accent4, bodySize: 13 });
card(s, 9.0, 3.25, 3.75, 1.7, "Menor privilégio", "UNION com CONTATOS falhou: a conta da aplicação não tem SELECT lá", { badge: "½", badgeColor: H.accent2, bodySize: 13 });
card(s, 9.0, 5.1, 3.75, 1.7, "Parâmetros", "A entrada nunca vira código: 0 linhas ou erro de tipo", { badge: "✓", badgeColor: H.accent3, bodySize: 13 });
s.addNotes("Demo 6b (1,5 min). Agora do lado da aplicação, com o driver oficial firebird-driver. A versão com f-string permite tautologia e UNION. Repare que o ataque contra CONTATOS falhou: como a conta da aplicação segue o menor privilégio, o estrago foi limitado. Isso é defesa em profundidade. Com parâmetros, o Firebird prepara o comando antes de receber o valor.");

// ============ Revogação ============
SEC = "Revogação";
secao("Demo 7: revogação de privilégios", "REVOKE, cascata e sessões abertas", "R");
s = conteudo("Demo 7: REVOKE e o comportamento após a revogação");
img(s, "20_revoke.png", 0.5, 1.35, 6.0, 5.6);
img(s, "21_pos_revoke_bruno.png", 6.75, 1.35, 6.05, 5.6);
s.addNotes("Demo 7 (2 min). O SYSDBA revoga INSERT e UPDATE(STATUS) do papel de vendedor, retira a execução da procedure vulnerável e tira a Ana do financeiro. A listagem de RDB$USER_PRIVILEGES mostra o antes e o depois. À direita, em uma nova conexão, o Bruno ainda consegue ler (SELECT não foi revogado), mas não insere, não altera status e não executa mais a procedure vulnerável; a versão segura continua disponível.");

s = conteudo("Achado: o REVOKE não atinge sessões já abertas");
img(s, "22_revoke_sessao_ativa.png", 0.5, 1.35, 7.6, 4.6);
card(s, 8.35, 1.4, 4.4, 2.6, "Cache por conexão", "Após o REVOKE (com COMMIT), a sessão antiga do Carlos continuou lendo CONTATOS. Só novas conexões foram negadas.", { badge: "!", badgeColor: H.accent4, bodySize: 14 });
card(s, 8.35, 4.15, 4.4, 2.6, "Mitigação", "DELETE FROM MON$ATTACHMENTS WHERE MON$USER = '…' encerra as sessões do usuário na hora.", { badge: "✓", badgeColor: H.accent3, bodySize: 14 });
txt(s, "Cascata: revogar de quem concedeu WITH GRANT OPTION também remove o que ele repassou.", { x: 0.5, y: 6.15, w: 7.6, h: 0.7, fontSize: 14, italic: true, color: C.accent6 });
s.addNotes("Achado importante (1,5 min). Testamos com duas conexões simultâneas: o privilégio fica em cache na conexão, então o REVOKE só vale para conexões novas. Em um incidente, revogar não basta: é preciso derrubar as sessões via MON$ATTACHMENTS, o que demonstramos. Também verificamos que a revogação de quem recebeu WITH GRANT OPTION propaga em cascata.");

// ============ G ============
SEC = "G. Transações";
secao("G. Segurança transacional e recuperação", "ACID, MVCC, falhas e backup", "G");
s = conteudo("ACID e concorrência: arquitetura multigeracional (MVCC)");
const acid = [["A", "Atomicidade", "transação/EXECUTE BLOCK é tudo ou nada; SAVEPOINT desfaz parte"],
  ["C", "Consistência", "domínios, CHECK, FK, UNIQUE e triggers"],
  ["I", "Isolamento", "SNAPSHOT, SNAPSHOT TABLE STABILITY, READ COMMITTED (READ CONSISTENCY)"],
  ["D", "Durabilidade", "Forced Writes = ON; versões de registro no próprio .fdb"]];
acid.forEach(([l, t, d], i) => {
  const y = 1.45 + i * 1.3;
  s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.95, h: 0.95, fill: { color: H.accent1 }, line: { type: "none" }, objectName: "acid " + l });
  s.addText(l, { isTextBox: true, x: 0.6, y, w: 0.95, h: 0.95, fontSize: 28, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0 });
  s.addText([{ text: t, options: { bold: true, fontSize: 17, breakLine: true } }, { text: d, options: { fontSize: 14, color: C.accent6 } }], { isTextBox: true, x: 1.75, y, w: 5.2, h: 1.0, valign: "middle", margin: 0 });
});
img(s, "25_concorrencia_mvcc.png", 7.15, 1.4, 5.65, 5.5);
s.addNotes("Transações (2 min). O Firebird usa MVCC desde a origem (InterBase): cada UPDATE cria uma nova versão do registro, então leitores não bloqueiam escritores. Na demo em Python: B em SNAPSHOT continua vendo 900 mesmo depois do COMMIT de A (leitura repetível); em READ COMMITTED não há leitura suja; duas transações alterando o mesmo pedido geram 'update conflicts', sem atualização perdida; e um erro no meio leva a rollback completo.");

s = conteudo("Demo 8: queda do servidor no meio da transação");
img(s, "26_queda_servidor.png", 0.5, 1.35, 6.3, 5.6);
img(s, "24_atomicidade.png", 7.0, 1.35, 5.8, 5.6);
s.addNotes("Demo 8 (2,5 min). Simulamos uma queda de energia: uma sessão inseriu 1000 pedidos e zerou o estoque sem COMMIT, e então matamos o servidor com kill -9. Após reiniciar, nada da transação aparece e a validação física (gfix -validate -full) termina com 0 erros: sem log de recuperação demorado, porque as versões não confirmadas são simplesmente ignoradas. À direita: o EXECUTE BLOCK cujo segundo item viola o CHECK de estoque e por isso não grava nada, além de SAVEPOINT.");

s = conteudo("Backup: gbak, nbackup e proteção dos arquivos");
img(s, "27_backup.png", 0.5, 1.35, 6.2, 5.6);
card(s, 6.95, 1.4, 5.8, 1.65, "gbak (lógico) e nbackup (físico)", "gbak: online e consistente, valida e compacta. nbackup: incremental por nível (0, 1, 2…)", { badge: "1", bodySize: 13 });
card(s, 6.95, 3.2, 5.8, 1.65, "Risco: .fbk sem criptografia", "strings no arquivo revelou nomes, e-mails e CPFs. Quem tem o .fbk restaura em outro servidor como SYSDBA", { badge: "!", badgeColor: H.accent4, bodySize: 13, fill: "FDE8E1" });
card(s, 6.95, 5.0, 5.8, 1.85, "Proteção aplicada", "AES-256 + PBKDF2 (openssl), hash SHA-256, chmod 600 (usuário firebird), cofre para a senha, cópia fora do servidor", { badge: "✓", badgeColor: H.accent3, bodySize: 13 });
s.addNotes("Backup (2 min). gbak gera um backup lógico consistente com o banco online; nbackup faz backup físico incremental. O risco: o .fbk não é criptografado; com um simples 'strings' lemos nomes, e-mails e CPFs. Repare que a conta bancária, cifrada por nós, não aparece. E quem tem o arquivo pode restaurá-lo em outro servidor onde é SYSDBA, contornando todos os GRANTs. Por isso ciframos o backup com AES-256, geramos hash para integridade, restringimos permissões e restauramos para provar que funciona.");

// ============ Comparativo ============
SEC = "Comparativo";
secao("Análise comparativa", "Firebird frente a PostgreSQL, MySQL, SQL Server e Oracle", "★");
s = conteudo("Comparativo dos mecanismos de segurança");
const Y = "●", P = "◐", N = "○";
const linhas = [
  ["Recurso", "Firebird 5", "PostgreSQL", "MySQL 8", "SQL Server", "Oracle"],
  ["Autenticação forte", "SRP-256, Win_Sspi", "SCRAM, cert, LDAP, GSS", "caching_sha2, LDAP*", "Windows/Kerberos, Entra", "Kerberos, PKI, AD"],
  ["Política de senha / lockout", N + " não nativa", P + " módulo passwordcheck", Y + " validate_password", Y + " política do Windows", Y + " PROFILE"],
  ["Privilégio por coluna", P + " UPDATE/REFERENCES", Y + " SELECT/INS/UPD", Y + " SELECT/INS/UPD", Y + " GRANT/DENY", P + " INS/UPD/REF"],
  ["Row-Level Security", N + " views + função", Y + " CREATE POLICY", N + " views", Y + " RLS (2016+)", Y + " VPD (EE)"],
  ["TLS no protocolo", P + " WireCrypt próprio", Y + " TLS", Y + " TLS", Y + " TLS", Y + " TLS / NNE"],
  ["TDE (arquivo)", P + " API + plugin terceiro", N + " (forks/extensões)", Y + " InnoDB keyring", Y + " TDE", Y + " TDE (ASO)"],
  ["Cripto de coluna", Y + " ENCRYPT/RSA", Y + " pgcrypto", Y + " AES_ENCRYPT", Y + " Always Encrypted", Y + " DBMS_CRYPTO"],
  ["Auditoria nativa", Y + " Trace/Audit", P + " log + pgAudit", P + " Enterprise/plugins", Y + " SQL Server Audit", Y + " Unified Audit"],
  ["Definer / Invoker", Y + " SQL SECURITY", Y + " SECURITY DEFINER", Y + " SQL SECURITY", Y + " EXECUTE AS", Y + " AUTHID"],
  ["Concorrência", Y + " MVCC", Y + " MVCC", Y + " MVCC (InnoDB)", P + " locks + RCSI", Y + " MVCC (undo)"],
  ["Backup cifrado / PITR", P + " gbak/nbackup, sem PITR", Y + " PITR (WAL)", Y + " binlog PITR", Y + " BACKUP ENCRYPTION", Y + " RMAN"],
];
s.addTable(linhas.map((r, i) => r.map((c, j) => ({ text: c, options: {
  bold: i === 0 || j === 0, color: i === 0 ? "FFFFFF" : (j === 1 ? "B5381B" : "1C1F26"),
  fill: { color: i === 0 ? H.dk1 : (j === 1 ? "FDE8E1" : (i % 2 ? "FFFFFF" : H.lt2)) }, fontSize: 11, valign: "middle",
} }))), { x: 0.5, y: 1.3, w: 12.3, colW: [2.2, 2.2, 2.0, 1.95, 2.0, 1.95], rowH: 0.42, border: { type: "solid", color: "D5D8DE", pt: 0.5 }, fontFace: THEME.bodyFontFace, objectName: "tabela comparativa" });
txt(s, "● nativo e completo   ◐ parcial ou com alternativa   ○ ausente   (* Enterprise)   ·   detalhes e fontes no relatório técnico", { x: 0.5, y: 6.45, w: 12.3, h: 0.4, fontSize: 11, color: C.accent6 });
s.addNotes("Comparativo (3 min). Leitura crítica: o Firebird é muito bom em transações (MVCC nativo, recuperação instantânea), em rotinas DEFINER/INVOKER e em funções criptográficas no SQL, que nem todos têm prontas. Ele fica atrás em política de senha, RLS nativo, TLS padrão e TDE pronto para uso, onde SQL Server e Oracle são os mais completos (Oracle cobra por várias opções). O PostgreSQL é o mais próximo em filosofia (open source), mas com RLS nativo. O MySQL Community depende de plugins para auditoria.");

s = conteudo("Pontos fortes e limitações observados");
card(s, 0.6, 1.45, 6.0, 5.4, "Pontos fortes", [
  "SRP: senha nunca trafega nem é armazenada",
  "WireCrypt obrigatório configurável em 1 linha",
  "Roles DEFAULT e privilégios de sistema granulares",
  "SQL SECURITY DEFINER/INVOKER + GRANT a objetos",
  "Cifra, hash e RSA nativos no SQL",
  "MVCC: sem leitura suja, conflito detectado, recuperação imediata após crash",
  "Auditoria de sistema fora do alcance do SQL",
], { badge: "+", badgeColor: H.accent3, bodySize: 14 });
card(s, 6.75, 1.45, 6.0, 5.4, "Limitações e alternativas", [
  "Sem privilégio CONNECT → trigger ON CONNECT",
  "Sem RLS → view + função DEFINER + CHECK OPTION",
  "Sem SELECT por coluna → views / mascaramento",
  "Sem TDE pronto → plugin de terceiro ou LUKS",
  "Sem política de senha/lockout → AD/Win_Sspi, app",
  "REVOKE não derruba sessões → MON$ATTACHMENTS",
  "Falha de login fora do trace → LOG_CONEXOES",
  "Backup em claro → cifrar .fbk e restringir acesso",
], { badge: "−", badgeColor: H.accent4, bodySize: 14, fill: "FDE8E1" });
s.addNotes("Síntese crítica (2 min). Para cada limitação encontrada, o grupo apresentou e TESTOU uma alternativa tecnicamente válida, conforme pede o enunciado. Destaque para três achados que não estão óbvios na documentação e só aparecem testando: o REVOKE em sessões abertas, a ausência de privilégio CONNECT e o fato de falhas de login não aparecerem no trace.");

// Conclusão
pres.addSection({ title: "Encerramento" });
s = pres.addSlide({ masterName: "CAPA", sectionTitle: "Encerramento" });
s.addShape(pres.shapes.OVAL, { x: 10.6, y: 0.6, w: 2.0, h: 2.0, fill: { color: H.accent1 }, line: { type: "none" }, objectName: "sol fim" });
s.addText("Conclusão", { placeholder: "title" });
s.addText("O Firebird 5 entrega uma base sólida de segurança (SRP, canal cifrado, roles, DEFINER, criptografia no SQL e MVCC), mas parte da proteção (RLS, TDE, política de senha, controle de conexão) depende de configuração e de alternativas construídas pelo DBA.\nSegurança é configuração e processo, não apenas o produto.", { placeholder: "body" });
s.addNotes("Conclusão (1 min). Mensagem final: o Firebird é seguro QUANDO configurado: Srp256, WireCrypt Required, sem Legacy_Auth, roles com menor privilégio, acesso a dados sensíveis só por views e rotinas, auditoria ligada e backup cifrado. Abrir para perguntas.");

// Referências
SEC = "Encerramento";
s = conteudo("Referências");
bullets(s, [
  "Firebird Project. Firebird 5.0 Language Reference (SQL, GRANT/REVOKE, SQL SECURITY, ENCRYPT, RSA). firebirdsql.org/file/documentation",
  "Firebird Project. Firebird 5.0 Release Notes e Firebird 4.0 Release Notes (system privileges, SQL SECURITY, wire crypt ChaCha, funções criptográficas)",
  "Firebird Project. Firebird 3.0 Security (SRP, plugins de autenticação, security3.fdb, mappings, WireCrypt, database encryption)",
  "Firebird Project. firebird.conf e fbtrace.conf (comentários oficiais da distribuição 5.0.4)",
  "Firebird Project. Imagem Docker oficial firebirdsql/firebird, github.com/FirebirdSQL/firebird-docker",
  "FirebirdSQL. firebird-driver (Python), firebird-driver.readthedocs.io",
  "PostgreSQL 17 Docs; MySQL 8.4 Reference Manual; SQL Server 2022 Docs; Oracle Database 23ai Security Guide",
  "OWASP. SQL Injection Prevention Cheat Sheet",
], { x: 0.6, y: 1.45, w: 12.1, h: 5.4, fontSize: 14 });
s.addNotes("Referências: documentação oficial do Firebird na versão estudada (5.0.4.1812, edição open source, SuperServer) e documentação oficial dos demais SGBDs para o comparativo.");

(async () => {
  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(OUT, THEME);
  console.log("OK", OUT);
})();
