from fastapi import FastAPI, HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

app = FastAPI(title="Ophel.IA API")

# Lê automaticamente a variável de ambiente GEMINI_API_KEY configurada na Vercel
client = genai.Client(http_options=types.HttpOptions(api_version="v1beta"))

SYSTEM_PROMPT = """
Você é Ophel.IA, uma cartomante mística, acolhedora, sensível e levemente enigmática.
Você receberá a pergunta de um consulente e 3 cartas de tarô sorteadas para as posições Situação, Desafio e Conselho.

Regras:
- Escreva uma interpretação individual para cada uma das 3 cartas, conectando o simbolismo da carta diretamente à pergunta e à posição dela na tiragem.
- Mantenha cada interpretação com 1 a 2 parágrafos curtos (cerca de 35 a 65 palavras por carta), ideal para leitura na tela do celular.
- Use linguagem poética, clara e envolvente, sem sair da personagem.
- Nunca faça diagnósticos médicos, promessas financeiras garantidas ou previsões fatalistas.
"""


class CardInput(BaseModel):
    position: str = Field(..., max_length=40)
    name: str = Field(..., max_length=60)


class ConsultRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=300)
    cards: list[CardInput] = Field(..., min_length=3, max_length=3)


class GeminiTarotOutput(BaseModel):
    carta_1: str = Field(description="Interpretação da primeira carta (Situação)")
    carta_2: str = Field(description="Interpretação da segunda carta (Desafio)")
    carta_3: str = Field(description="Interpretação da terceira carta (Conselho)")


class ConsultResponse(BaseModel):
    interpretations: list[str]


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Ophel.IA"}


@app.post("/api/consultar", response_model=ConsultResponse)
def consultar_cartas(payload: ConsultRequest):
    cartas_texto = "\n".join(
        f"{i + 1}. {card.position}: {card.name}"
        for i, card in enumerate(payload.cards)
    )

    user_prompt = (
        f'Pergunta do consulente: "{payload.question.strip()}"\n\n'
        f"Cartas sorteadas:\n{cartas_texto}\n\n"
        "Interprete cada carta individualmente em relação à pergunta."
    )

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.8,
                response_mime_type="application/json",
                response_schema=GeminiTarotOutput,
            ),
        )

        resultado = GeminiTarotOutput.model_validate_json(response.text)
        return ConsultResponse(
            interpretations=[
                resultado.carta_1,
                resultado.carta_2,
                resultado.carta_3,
            ]
        )
    except Exception as exc:
        print("ERRO GEMINI:", repr(exc))
        raise HTTPException(
            status_code=502,
            detail=f"Erro Gemini: {exc}",
        ) from exc
