# HMV Financeiro

Protótipo navegável de **Gestão do Ciclo da Conta Hospitalar** para o Hospital Moinhos de Vento,
derivado do protótipo da Santa Casa (`CBBrigido/santa-casa-financeiro`).

Só front (React + TanStack Start + Vite). Todos os dados são mockados em `src/lib/mock-data.ts`.
Unidades, convênios e volumes foram calibrados com números agregados da base INST_SML.
Pacientes, médicos e usuários são fictícios.

Telas: Dashboard, Fluxo de Contas (kanban da esteira de auditoria), Gestão de Alertas e Configurações.

## Rodar local

```sh
npm install
npm run dev
```
