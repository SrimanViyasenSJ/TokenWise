# Token estimation

A local js-tiktoken encoder is initialized on demand and cached for the latest matching vocabulary. GPT-4o, GPT-4.1, GPT-4.5, GPT-5 and recognized o-series labels use o200k_base. GPT-3.5 and older GPT-4 labels use cl100k_base. Recognized labels receive medium confidence because the displayed model and visible formatting may differ from the actual request. Text chunks of 8,192 UTF-16 units bound individual encoding work and can alter boundary counts.

Other labels, including Claude, Gemini or Unknown, use the ceiling of UTF-8 bytes divided by 3.6. This low-confidence approximation varies with language, Tamil combining marks, punctuation, JSON, code and Markdown. No provider-specific accuracy guarantee is implied.

Visible totals sum unique observed message estimates once. Visible context is the running sum within the selected conversation window. No repeated sending of previous messages is assumed. Provider-reported measurements are unavailable.

API-equivalent cost equals (input tokens × input rate + output tokens × output rate) / 1,000,000. Model labels must match exactly. The optional GPT-4o preset uses standard uncached text rates from [OpenAI](https://developers.openai.com/api/docs/models/gpt-4o), checked 2026-12-18. Other rates are manual. USD and INR conversion uses the supplied INR per USD. Missing rates or conversion yield unavailable. Editing a rate recalculates historical estimates.
