
const API_URL = "/api/consultar";

const POSITIONS = ["Situação", "Desafio", "Conselho"];

const MAJOR_ARCANA = [
  { file: "00-TheFool", name: "O Louco" },
  { file: "01-TheMagician", name: "O Mago" },
  { file: "02-TheHighPriestess", name: "A Sacerdotisa" },
  { file: "03-TheEmpress", name: "A Imperatriz" },
  { file: "04-TheEmperor", name: "O Imperador" },
  { file: "05-TheHierophant", name: "O Hierofante" },
  { file: "06-TheLovers", name: "Os Enamorados" },
  { file: "07-TheChariot", name: "O Carro" },
  { file: "08-Strength", name: "A Força" },
  { file: "09-TheHermit", name: "O Eremita" },
  { file: "10-WheelOfFortune", name: "A Roda da Fortuna" },
  { file: "11-Justice", name: "A Justiça" },
  { file: "12-TheHangedMan", name: "O Enforcado" },
  { file: "13-Death", name: "A Morte" },
  { file: "14-Temperance", name: "A Temperança" },
  { file: "15-TheDevil", name: "O Diabo" },
  { file: "16-TheTower", name: "A Torre" },
  { file: "17-TheStar", name: "A Estrela" },
  { file: "18-TheMoon", name: "A Lua" },
  { file: "19-TheSun", name: "O Sol" },
  { file: "20-Judgement", name: "O Julgamento" },
  { file: "21-TheWorld", name: "O Mundo" },
];

const SUITS = [
  { prefix: "Cups", label: "Copas" },
  { prefix: "Pentacles", label: "Ouros" },
  { prefix: "Swords", label: "Espadas" },
  { prefix: "Wands", label: "Paus" },
];

const RANKS = [
  "Ás", "Dois", "Três", "Quatro", "Cinco", "Seis", "Sete",
  "Oito", "Nove", "Dez", "Pajem", "Cavaleiro", "Rainha", "Rei",
];

// Monta o baralho completo com as 78 cartas
const DECK = [
  ...MAJOR_ARCANA,
  ...SUITS.flatMap((suit) =>
    RANKS.map((rank, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      return {
        file: `${suit.prefix}${num}`,
        name: `${rank} de ${suit.label}`,
      };
    })
  ),
];

const form = document.getElementById("consult-form");
const questionInput = document.getElementById("question-input");
const submitBtn = document.getElementById("submit-btn");
const statusMsg = document.getElementById("status-msg");
const cardSlots = Array.from(document.querySelectorAll(".card-slot"));

const modal = document.getElementById("card-modal");
const modalPosition = document.getElementById("modal-position");
const modalTitle = document.getElementById("modal-title");
const modalImg = document.getElementById("modal-img");
const modalInterpretation = document.getElementById("modal-interpretation");

let currentReading = [];

function drawThreeCards() {
  const pool = [...DECK];
  const drawn = [];
  for (let i = 0; i < 3; i++) {
    const randomIndex = Math.floor(Math.random() * pool.length);
    drawn.push(pool.splice(randomIndex, 1)[0]);
  }
  return drawn;
}

function getPixelPath(card) {
  return `PixelTarot/${card.file}_edited.jpg`;
}

function getFullPath(card) {
  return `Cards-jpg/${card.file}.jpg`;
}

async function fetchInterpretations(question, cards) {
  if (!API_URL) {
    // Simulação local para testar o fluxo antes de subir o backend
    await new Promise((resolve) => setTimeout(resolve, 1100));
    return cards.map(
      (card, i) =>
        `Como ${POSITIONS[i].toLowerCase()}, ${card.name} ilumina sua questão ("${question}"). Conecte a URL do backend em API_URL para receber a leitura real do Gemini.`
    );
  }

  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      cards: cards.map((card, i) => ({
        position: POSITIONS[i],
        name: card.name,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error("Não foi possível consultar a cartomante agora.");
  }

  // Espera do backend: { interpretations: ["texto 1", "texto 2", "texto 3"] }
  const data = await response.json();
  return data.interpretations;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  const drawnCards = drawThreeCards();
  currentReading = drawnCards.map((card, i) => ({
    ...card,
    position: POSITIONS[i],
    interpretation: "Consultando os arcanos...",
  }));

  // Revela imediatamente as 3 cartas em Pixel Art enquanto a IA processa
  submitBtn.disabled = true;
  statusMsg.classList.remove("ready");
  statusMsg.textContent = "As cartas foram lançadas... interpretando sua leitura.";

  cardSlots.forEach((slot, i) => {
    const img = slot.querySelector("img");
    const nameEl = slot.querySelector(".card-name");
    img.src = getPixelPath(drawnCards[i]);
    img.alt = drawnCards[i].name;
    nameEl.textContent = drawnCards[i].name;
    slot.classList.add("drawn", "loading");
    slot.disabled = false;
  });

  try {
    const interpretations = await fetchInterpretations(question, drawnCards);
    currentReading.forEach((item, i) => {
      item.interpretation = interpretations[i] || "Sem interpretação disponível.";
    });

    statusMsg.classList.add("ready");
    statusMsg.textContent = "Leitura pronta. Toque em cada carta para revelar a mensagem.";
  } catch (error) {
    statusMsg.textContent = "Ocorreu um erro ao conectar com o oráculo. Tente novamente.";
    currentReading.forEach((item) => {
      item.interpretation = "Não foi possível carregar a interpretação desta carta.";
    });
  } finally {
    cardSlots.forEach((slot) => slot.classList.remove("loading"));
    submitBtn.disabled = false;
  }
});

// Abre o modal com a imagem em alta definição (Cards-jpg) e a interpretação
cardSlots.forEach((slot) => {
  slot.addEventListener("click", () => {
    const index = Number(slot.dataset.index);
    const item = currentReading[index];
    if (!item) return;

    modalPosition.textContent = item.position;
    modalTitle.textContent = item.name;
    modalImg.src = getFullPath(item);
    modalImg.alt = item.name;
    modalInterpretation.textContent = item.interpretation;

    modal.classList.remove("hidden");
  });
});

// Fecha o modal ao clicar em qualquer lugar da tela
modal.addEventListener("click", () => {
  modal.classList.add("hidden");
});