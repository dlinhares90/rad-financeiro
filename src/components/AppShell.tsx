import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BellRing,
  Columns3,
  Database,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Settings,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import { ContaDetalhesDialog } from "@/components/ContaDetalhesDialog";
import { HOJE, nivelPrazo } from "@/lib/mock-data";
import { CONTAS_POS } from "@/lib/pos-faturamento";
import { useAppStore } from "@/lib/app-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const nav = [
  { to: "/", label: "Visão geral", icon: LayoutDashboard },
  { to: "/fluxo-de-contas", label: "Fluxo de Contas", icon: Columns3 },
  { to: "/pos-faturamento", label: "Pós-faturamento e repasse", icon: HandCoins },
  { to: "/produtividade", label: "Produtividade e metas", icon: Target },
  { to: "/gestao-de-alertas", label: "Gestão de Alertas", icon: BellRing, soAdmin: true },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const satisfies readonly {
  to: string;
  label: string;
  icon: typeof Bell;
  soAdmin?: boolean;
}[];

/** Marca no padrão do Jornada Cirúrgica: bloco azul arredondado com o cata-vento e o eixo em laranja. */
function Marca() {
  return (
    <div className="flex items-center gap-3 px-2">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
        <rect width="36" height="36" rx="9" fill="#0a5190" />
        <g fill="#fff">
          <path d="M18 18 L18 7 Q23 10.5 18 18 Z" />
          <path d="M18 18 L29 18 Q25.5 23 18 18 Z" />
          <path d="M18 18 L18 29 Q13 25.5 18 18 Z" />
          <path d="M18 18 L7 18 Q10.5 13 18 18 Z" />
        </g>
        <circle cx="18" cy="18" r="2.6" fill="#ff8310" />
      </svg>
      <div className="leading-tight">
        <p className="font-medium text-primary">HMV Financeiro</p>
        <p className="text-xs text-muted-foreground">Ciclo da conta hospitalar</p>
      </div>
    </div>
  );
}

const hojeExtenso = () =>
  HOJE.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

export function AppShell({
  title,
  crumb,
  sub,
  children,
}: {
  title: string;
  /** Linha pequena em maiúsculas acima do título; padrão: a data de hoje. */
  crumb?: string | undefined;
  /** Uma frase sob o título dizendo para que serve a tela. */
  sub?: ReactNode;
  children: ReactNode;
}) {
  const {
    contas,
    usuarioAtual,
    usuarios,
    setUsuarioAtual,
    setores,
    notificacoes,
    marcarNotificacoesLidas,
    contaAberta,
    abrirConta,
    podeGerirAlertas,
  } = useAppStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const naoLidas = notificacoes.filter((n) => !n.lida).length;
  const vencidas = contas.filter((c) => nivelPrazo(c) === "vencido").length;
  const glosasATratar = CONTAS_POS.filter((c) => c.situacaoGlosa === "a-tratar").length;
  const setor = setores.find((s) => s.id === usuarioAtual.setorId)?.nome ?? "—";
  const iniciais = usuarioAtual.nome
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("");

  return (
    <div className="min-h-screen w-full bg-background md:flex">
      <aside className="flex flex-col gap-6 border-b bg-sidebar p-4 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <Marca />
        <nav aria-label="Navegação" className="flex flex-wrap gap-1 md:flex-col">
          {nav
            .filter((item) => !("soAdmin" in item) || podeGerirAlertas)
            .map((item) => {
              const ativo = pathname === item.to;
              const badge =
                item.to === "/fluxo-de-contas" && vencidas > 0
                  ? vencidas
                  : item.to === "/pos-faturamento" && glosasATratar > 0
                    ? glosasATratar
                    : null;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={ativo ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent ${
                    ativo ? "bg-accent font-medium text-accent-foreground" : "text-foreground/80"
                  }`}
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  {badge && (
                    <span
                      className="rounded-full bg-destaque px-2 text-xs font-medium text-white"
                      title={
                        item.to === "/pos-faturamento"
                          ? `${badge} glosas a tratar`
                          : `${badge} contas com prazo de envio vencido`
                      }
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
        </nav>

        <div className="mt-auto hidden space-y-3 md:block">
          <div className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs text-muted-foreground">
            <Database className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-foreground">Protótipo · dados simulados</p>
              <p>Volumes calibrados pelo INST_SML</p>
            </div>
          </div>
          <div className="space-y-2 rounded-lg bg-muted p-3">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                {iniciais}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium">{usuarioAtual.nome}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {setor} · {usuarioAtual.perfil}
                </p>
              </div>
            </div>
            <Select value={usuarioAtual.id} onValueChange={setUsuarioAtual}>
              <SelectTrigger className="h-8 w-full bg-card text-xs" aria-label="Simular usuário">
                <SelectValue placeholder="Simular usuário" />
              </SelectTrigger>
              <SelectContent>
                {usuarios.map((u) => (
                  <SelectItem key={u.id} value={u.id} className="text-xs">
                    {u.nome} — {setores.find((s) => s.id === u.setorId)?.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <button className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent">
            <LogOut className="size-3.5" aria-hidden="true" /> Sair
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-start justify-between gap-4 px-4 pt-6 md:px-6 md:pt-8">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {crumb ?? hojeExtenso()}
            </p>
            <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
            {sub && <div className="max-w-[75ch] text-sm text-muted-foreground">{sub}</div>}
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu onOpenChange={(o) => o && marcarNotificacoesLidas()}>
              <DropdownMenuTrigger
                className="relative grid size-9 place-items-center rounded-full border bg-card text-muted-foreground transition-colors hover:bg-accent"
                aria-label="Notificações"
              >
                <Bell className="size-4" />
                {naoLidas > 0 && (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-destaque" />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel>Notificações</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notificacoes.length === 0 && (
                  <DropdownMenuItem disabled>Nenhuma notificação</DropdownMenuItem>
                )}
                <div className="max-h-[360px] overflow-y-auto">
                  {notificacoes.slice(0, 20).map((n) => (
                    <DropdownMenuItem
                      key={n.id}
                      className={`flex-col items-start gap-0.5 ${n.contaId ? "cursor-pointer" : ""}`}
                      onSelect={() => n.contaId && abrirConta(n.contaId)}
                    >
                      <span className="text-xs font-medium">{n.titulo}</span>
                      <span className="text-xs text-muted-foreground">{n.descricao}</span>
                      <span className="text-[10px] text-muted-foreground/70">
                        {n.data}
                        {n.contaId && " · clique para abrir a conta"}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </div>
                {podeGerirAlertas && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="justify-center text-xs font-medium"
                      onSelect={() => navigate({ to: "/gestao-de-alertas" })}
                    >
                      <BellRing className="size-3.5" /> Gerenciar alertas
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
              Protótipo · dados simulados
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <ContaDetalhesDialog conta={contaAberta} onOpenChange={(o) => !o && abrirConta(null)} />
    </div>
  );
}
