# Chat adapters

| Site | Conversation path | Editor and message hints |
| --- | --- | --- |
| ChatGPT | /c/id | prompt-textarea, data-message-author-role |
| Claude | /chat/id | ProseMirror, user-message, font-claude-message |
| Gemini | /app/id | rich-textarea, user-query and model-response |

The observer batches DOM mutations for 650 ms. Visible roles are read in document order. A visible stop button or stream indicator postpones the last assistant message. Repeated updates with a stable ID replace that record. Missing IDs fall back to role and document position. The in-memory comparison resets when the URL conversation ID changes.

The popup reports unavailable editors. No persistent messages are created until a recognized conversation path appears. Unexpected selectors, hidden or virtualized messages, changing IDs and reordered history can produce missed or additional records. A new assistant ID can represent a separate generation. Rich-editor replacement uses a user-initiated insert command and checks the resulting text. Use copy if insertion fails.

For a selector change, add a sanitized fixture first. Verify hidden content, input replacement, stop signals, history navigation and repeated renders. Live testing remains pending for all three sites.
