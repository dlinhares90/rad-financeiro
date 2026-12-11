import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppStore } from "@/lib/app-store";
import { STAGES, type Perfil, type Setor, type StageId, type Usuario } from "@/lib/mock-data";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — HMV Financeiro" },
      {
        name: "description",
        content:
          "Gerencie usuários, perfis e setores e defina em quais etapas do fluxo cada setor pode atuar.",
      },
      { property: "og:title", content: "Configurações — HMV Financeiro" },
      {
        property: "og:description",
        content: "Cadastro de usuários e setores com permissões por etapa da esteira.",
      },
    ],
  }),
  component: ConfiguracoesPage,
});

const PERFIS: Perfil[] = ["Administrador", "Gestor", "Assistente"];
const novoId = () => Math.random().toString(36).slice(2, 8);

function ConfiguracoesPage() {
  return (
    <AppShell
      title="Configurações"
      sub="Usuários, setores e em quais etapas da esteira cada setor pode atuar."
    >
      <div className="p-4 md:p-6">
        <Tabs defaultValue="usuarios">
          <TabsList>
            <TabsTrigger value="usuarios">Usuários</TabsTrigger>
            <TabsTrigger value="setores">Setores</TabsTrigger>
          </TabsList>
          <TabsContent value="usuarios" className="mt-4">
            <UsuariosTab />
          </TabsContent>
          <TabsContent value="setores" className="mt-4">
            <SetoresTab />
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}

function UsuariosTab() {
  const { usuarios, setUsuarios, setores } = useAppStore();
  const [edit, setEdit] = useState<Usuario | null>(null);
  const [open, setOpen] = useState(false);

  const abrirNovo = () => {
    setEdit({
      id: "",
      nome: "",
      email: "",
      perfil: "Assistente",
      setorId: setores[0]?.id ?? "",
      ativo: true,
    });
    setOpen(true);
  };

  const salvar = () => {
    if (!edit) return;
    if (!edit.nome.trim() || !edit.email.trim()) {
      toast.error("Preencha nome e e-mail.");
      return;
    }
    if (edit.id) {
      setUsuarios(usuarios.map((u) => (u.id === edit.id ? edit : u)));
      toast.success("Usuário atualizado.");
    } else {
      setUsuarios([...usuarios, { ...edit, id: novoId() }]);
      toast.success("Usuário cadastrado.");
    }
    setOpen(false);
  };

  return (
    <div className="card-surface p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Usuários</h2>
          <p className="text-xs text-muted-foreground">
            Perfis de acesso e setor associado de cada colaborador.
          </p>
        </div>
        <Button size="sm" onClick={abrirNovo}>
          <Plus className="size-4" /> Novo Usuário
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Setor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.nome}</TableCell>
                <TableCell className="text-muted-foreground">{u.email}</TableCell>
                <TableCell>{u.perfil}</TableCell>
                <TableCell>{setores.find((s) => s.id === u.setorId)?.nome ?? "—"}</TableCell>
                <TableCell>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${
                      u.ativo
                        ? "bg-secondary text-secondary-foreground"
                        : "bg-danger-soft text-danger-foreground"
                    }`}
                  >
                    {u.ativo ? "Ativo" : "Inativo"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Editar"
                    onClick={() => {
                      setEdit(u);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Excluir"
                    onClick={() => {
                      setUsuarios(usuarios.filter((x) => x.id !== u.id));
                      toast.success("Usuário removido.");
                    }}
                  >
                    <Trash2 className="size-4 text-danger" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Editar usuário" : "Novo usuário"}</DialogTitle>
            <DialogDescription>
              Defina perfil e setor — o setor determina as etapas do fluxo em que o usuário atua.
            </DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <div>
                <Label htmlFor="nome">Nome</Label>
                <Input
                  id="nome"
                  className="mt-1"
                  value={edit.nome}
                  onChange={(e) => setEdit({ ...edit, nome: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  className="mt-1"
                  value={edit.email}
                  onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Perfil</Label>
                  <Select
                    value={edit.perfil}
                    onValueChange={(v) => setEdit({ ...edit, perfil: v as Perfil })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PERFIS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Setor</Label>
                  <Select
                    value={edit.setorId}
                    onValueChange={(v) => setEdit({ ...edit, setorId: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {setores.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="ativo"
                  checked={edit.ativo}
                  onCheckedChange={(v) => setEdit({ ...edit, ativo: v })}
                />
                <Label htmlFor="ativo">Usuário ativo</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={salvar}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SetoresTab() {
  const { setores, setSetores, usuarios } = useAppStore();
  const [edit, setEdit] = useState<Setor | null>(null);
  const [open, setOpen] = useState(false);

  const salvar = () => {
    if (!edit) return;
    if (!edit.nome.trim()) {
      toast.error("Informe o nome do setor.");
      return;
    }
    if (edit.id) {
      setSetores(setores.map((s) => (s.id === edit.id ? edit : s)));
      toast.success("Setor atualizado — permissões aplicadas ao Kanban.");
    } else {
      setSetores([...setores, { ...edit, id: novoId() }]);
      toast.success("Setor cadastrado.");
    }
    setOpen(false);
  };

  const toggle = (etapa: StageId, on: boolean) => {
    if (!edit) return;
    setEdit({
      ...edit,
      etapas: on ? [...edit.etapas, etapa] : edit.etapas.filter((e) => e !== etapa),
    });
  };

  return (
    <div className="card-surface p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Setores</h2>
          <p className="text-xs text-muted-foreground">
            As etapas marcadas definem onde o setor pode movimentar contas no Kanban.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEdit({ id: "", nome: "", etapas: [] });
            setOpen(true);
          }}
        >
          <Plus className="size-4" /> Novo Setor
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Setor</TableHead>
              <TableHead>Etapas permitidas</TableHead>
              <TableHead>Usuários</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {setores.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.nome}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {s.etapas.length === 0 && (
                      <span className="text-xs text-muted-foreground">Nenhuma</span>
                    )}
                    {s.etapas.map((e) => (
                      <span
                        key={e}
                        className="rounded bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground"
                      >
                        {STAGES.find((st) => st.id === e)?.nome}
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {usuarios.filter((u) => u.setorId === s.id).length}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Editar"
                    onClick={() => {
                      setEdit(s);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Excluir"
                    onClick={() => {
                      setSetores(setores.filter((x) => x.id !== s.id));
                      toast.success("Setor removido.");
                    }}
                  >
                    <Trash2 className="size-4 text-danger" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Editar setor" : "Novo setor"}</DialogTitle>
            <DialogDescription>
              Marque as etapas do fluxo em que os usuários deste setor podem atuar.
            </DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-4">
              <div>
                <Label htmlFor="setor-nome">Nome do setor</Label>
                <Input
                  id="setor-nome"
                  className="mt-1"
                  value={edit.nome}
                  onChange={(e) => setEdit({ ...edit, nome: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>Etapas do Kanban</Label>
                {STAGES.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={edit.etapas.includes(s.id)}
                      onCheckedChange={(v) => toggle(s.id, v === true)}
                    />
                    {s.nome}
                  </label>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={salvar}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
