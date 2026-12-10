import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, BellRing, LayoutDashboard, Target, LogOut, Settings, Columns3 } from "lucide-react";
import type { ReactNode } from "react";
import { ContaDetalhesDialog } from "@/components/ContaDetalhesDialog";
import { LogoHMV } from "@/components/LogoHMV";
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
  { to: "/produtividade", label: "Produtividade e metas", icon: Target },
  { to: "/gestao-de-alertas", label: "Gestão de Alertas", icon: BellRing, soAdmin: true },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const satisfies readonly {
  to: string;
  label: string;
  icon: typeof Bell;
  soAdmin?: boolean;
}[];

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const {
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
  const setor = setores.find((s) => s.id === usuarioAtual.setorId)?.nome ?? "—";
  const iniciais = usuarioAtual.nome
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("");

  return (
    <div className="flex min-h-screen w-full bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col bg-navy text-navy-foreground md:flex">
        <div className="flex h-[74px] items-center gap-3 border-b border-navy-border px-6">
          <LogoHMV className="size-9 shrink-0 text-navy-foreground" />
          <div className="leading-none">
            <div className="font-serif text-sm font-semibold tracking-[0.16em]">MOINHOS</div>
            <div className="mt-1 font-serif text-[10px] tracking-[0.24em] text-navy-foreground/70">
              DE VENTO
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5">
          <div className="px-3 pb-2 text-[11px] font-medium tracking-wide text-navy-foreground/50">
            Menu
          </div>
          {nav
            .filter((item) => !("soAdmin" in item) || podeGerirAlertas)
            .map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? "bg-navy-active font-medium text-navy-foreground"
                      : "text-navy-foreground/70 hover:bg-navy-active/50 hover:text-navy-foreground"
                  }`}
                >
                  <item.icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
        </nav>

        <div className="border-t border-navy-border px-3 py-4">
          <button className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-navy-foreground/70 transition-colors hover:bg-navy-active/50">
            <LogOut className="size-4" /> Sair
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:ml-60">
        <header className="sticky top-0 z-10 flex h-[74px] flex-wrap items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-foreground md:text-xl">
            {title}
          </h1>

          <div className="flex items-center gap-2 md:gap-3">
            <Select value={usuarioAtual.id} onValueChange={setUsuarioAtual}>
              <SelectTrigger className="h-9 w-[210px] text-xs" aria-label="Simular usuário">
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

            <span className="hidden rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground sm:inline">
              {usuarioAtual.perfil}
            </span>

            <DropdownMenu onOpenChange={(o) => o && marcarNotificacoesLidas()}>
              <DropdownMenuTrigger className="relative grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary">
                <Bell className="size-5" />
                {naoLidas > 0 && (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger" />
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
                      <span className="text-xs font-semibold">{n.titulo}</span>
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

            <div
              className="grid size-9 place-items-center rounded-full bg-navy text-xs font-semibold text-navy-foreground"
              title={`${usuarioAtual.nome} — ${setor}`}
            >
              {iniciais}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <ContaDetalhesDialog conta={contaAberta} onOpenChange={(o) => !o && abrirConta(null)} />
    </div>
  );
}
