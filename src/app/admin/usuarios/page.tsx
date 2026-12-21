import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { EntityForm } from "@/components/admin/EntityForm";
import { ActionButton } from "@/components/admin/AdminActions";

export default async function Users() {
  const me = await pageRequireStaff("/admin/usuarios", "users:manage");
  const users = await prisma.user.findMany({ where: { role: { in: ["ADMIN", "STAFF"] } }, orderBy: { createdAt: "asc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Usuários internos" />
      <p className="text-sm text-ink-soft">
        <strong>Funcionário:</strong> pedidos, agendamentos, produtos, estoque, serviços e horários (sem alterar preços). <strong>Administrador:</strong> acesso total, incluindo cupons, frete, pagamentos, configurações e usuários.
      </p>
      <details className="card p-6">
        <summary className="cursor-pointer font-display text-xl font-bold">+ Novo usuário interno</summary>
        <div className="mt-4">
          <EntityForm
            url="/api/admin/users"
            resetOnSuccess
            fields={[
              { name: "name", label: "Nome", type: "text", required: true },
              { name: "email", label: "E-mail", type: "email", required: true },
              { name: "phone", label: "Telefone", type: "text" },
              { name: "role", label: "Função", type: "select", options: [{ value: "STAFF", label: "Funcionário" }, { value: "ADMIN", label: "Administrador" }] },
              { name: "password", label: "Senha inicial", type: "password", required: true, help: "Mín. 8 caracteres com letras e números. Peça para a pessoa trocar no primeiro acesso." },
            ]}
            initial={{ name: "", email: "", phone: "", role: "STAFF", password: "" }}
          />
        </div>
      </details>
      <Table head={["Nome", "E-mail", "Função", "Status", "Ações"]}>
        {users.map((u) => (
          <tr key={u.id}>
            <td className="px-4 py-3">{u.name}{u.id === me.id && " (você)"}</td>
            <td className="px-4 py-3">{u.email}</td>
            <td className="px-4 py-3">{u.role === "ADMIN" ? "Administrador" : "Funcionário"}</td>
            <td className="px-4 py-3">{u.active ? "Ativo" : "Desativado"}</td>
            <td className="px-4 py-3">
              {u.id !== me.id && (
                <div className="flex flex-wrap gap-1">
                  <ActionButton url={`/api/admin/users/${u.id}`} body={{ role: u.role === "ADMIN" ? "STAFF" : "ADMIN" }} label={u.role === "ADMIN" ? "Tornar funcionário" : "Tornar admin"} confirm="Alterar a função deste usuário?" />
                  <ActionButton url={`/api/admin/users/${u.id}`} body={{ active: !u.active }} label={u.active ? "Desativar" : "Reativar"} className="btn-ghost btn-sm" />
                  <ActionButton url={`/api/admin/users/${u.id}`} body={{ role: "CUSTOMER" }} label="Remover acesso" confirm="Remover o acesso ao painel?" className="btn-ghost btn-sm text-red-700" />
                </div>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
