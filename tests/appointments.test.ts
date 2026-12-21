import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { cancelOwnAppointment, createAppointment, getAvailability, adminUpdateAppointment } from "@/server/appointments";
import { updateSettings } from "@/server/settings";
import { spDateTime } from "@/lib/time";
import { makeService, makeUser, openAllWeek } from "./factories";

// Data fixa: "agora" = 2030-03-04 08:00 (Brasília). Agendamentos no dia seguinte.
const NOW = spDateTime("2030-03-04", "08:00");
const DAY = "2030-03-05";

function input(serviceId: string, time = "10:00", petName = "Thor") {
  return { serviceId, customerName: "Ana", phone: "11999998888", petName, species: "CACHORRO", petSize: "PEQUENO", date: DAY, time, notes: "" };
}

describe("agendamentos", () => {
  it("lista horários conforme expediente e duração", async () => {
    await openAllWeek("09:00", "12:00");
    const s = await makeService(60);
    const { slots } = await getAvailability(s.id, DAY, NOW);
    expect(slots.map((x) => x.time)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
    expect(slots.every((x) => x.available)).toBe(true);
  });

  it("cria agendamento e bloqueia conflito de horário", async () => {
    await openAllWeek();
    const s = await makeService(60);
    const a = await makeUser();
    const b = await makeUser();
    const appt = await createAppointment(a.id, input(s.id, "10:00"), NOW);
    expect(appt.status).toBe("REQUESTED");
    expect(appt.startsAt.toISOString()).toBe("2030-03-05T13:00:00.000Z");
    await expect(createAppointment(b.id, input(s.id, "10:30", "Mel"), NOW)).rejects.toMatchObject({ status: 409 });
    await expect(createAppointment(b.id, input(s.id, "11:00", "Mel"), NOW)).resolves.toBeTruthy();
    const { slots } = await getAvailability(s.id, DAY, NOW);
    expect(slots.find((x) => x.time === "10:00")!.available).toBe(false);
  });

  it("não permite agendamento duplicado do mesmo pet", async () => {
    await openAllWeek();
    await updateSettings({ slotCapacity: 3 });
    const s = await makeService(60);
    const a = await makeUser();
    await createAppointment(a.id, input(s.id), NOW);
    await expect(createAppointment(a.id, input(s.id), NOW)).rejects.toMatchObject({ status: 409, code: "DUPLICATE" });
  });

  it("requisições simultâneas para a mesma vaga: só uma vence", async () => {
    await openAllWeek();
    const s = await makeService(60);
    const users = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser()));
    const results = await Promise.allSettled(users.map((u, i) => createAppointment(u.id, input(s.id, "14:00", `Pet${i}`), NOW)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.appointment.count()).toBe(1);
  });

  it("respeita capacidade configurável", async () => {
    await openAllWeek();
    await updateSettings({ slotCapacity: 2 });
    const s = await makeService(60);
    const users = await Promise.all([1, 2, 3].map(() => makeUser()));
    const results = await Promise.allSettled(users.map((u, i) => createAppointment(u.id, input(s.id, "15:00", `P${i}`), NOW)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
  });

  it("recusa dia fechado, data passada, antecedência mínima, bloqueio e porte não atendido", async () => {
    await prisma.businessHour.create({ data: { weekday: 2, openTime: "09:00", closeTime: "18:00" } }); // terça
    const s = await makeService(60);
    const u = await makeUser();
    // 2030-03-06 é quarta: fechado
    await expect(createAppointment(u.id, { ...input(s.id), date: "2030-03-06" }, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(createAppointment(u.id, { ...input(s.id), date: "2030-03-01" }, NOW)).rejects.toMatchObject({ status: 400 });
    // antecedência mínima de 2h: às 08:00 do mesmo dia não dá para 09:00
    const sameDayNow = spDateTime(DAY, "08:00");
    await expect(createAppointment(u.id, input(s.id, "09:00"), sameDayNow)).rejects.toMatchObject({ status: 409 });
    await prisma.scheduleBlock.create({ data: { startsAt: spDateTime(DAY, "12:00"), endsAt: spDateTime(DAY, "14:00"), reason: "Almoço" } });
    await expect(createAppointment(u.id, input(s.id, "12:30"), NOW)).rejects.toMatchObject({ status: 409 });
    await expect(createAppointment(u.id, { ...input(s.id), petSize: "GIGANTE" }, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(createAppointment(u.id, { ...input(s.id), time: "17:30" }, NOW)).rejects.toMatchObject({ status: 400 });
  });

  it("cancelamento pelo cliente respeita antecedência e dono", async () => {
    await openAllWeek();
    const s = await makeService(60);
    const u = await makeUser();
    const other = await makeUser();
    const appt = await createAppointment(u.id, input(s.id, "16:00"), NOW);
    await expect(cancelOwnAppointment(other.id, appt.id, NOW)).rejects.toMatchObject({ status: 404 });
    await expect(cancelOwnAppointment(u.id, appt.id, spDateTime(DAY, "10:00"))).rejects.toMatchObject({ status: 400 });
    const c = await cancelOwnAppointment(u.id, appt.id, NOW);
    expect(c.status).toBe("CANCELLED");
    // Vaga liberada
    await expect(createAppointment(other.id, input(s.id, "16:00", "Bob"), NOW)).resolves.toBeTruthy();
  });

  it("admin confirma e conclui; transições inválidas são recusadas", async () => {
    await openAllWeek();
    const s = await makeService(60);
    const u = await makeUser();
    const admin = await makeUser("STAFF");
    const appt = await createAppointment(u.id, input(s.id), NOW);
    await expect(adminUpdateAppointment(appt.id, { status: "COMPLETED" }, admin.id)).rejects.toMatchObject({ status: 400 });
    await adminUpdateAppointment(appt.id, { status: "CONFIRMED" }, admin.id);
    const done = await adminUpdateAppointment(appt.id, { status: "COMPLETED" }, admin.id);
    expect(done.status).toBe("COMPLETED");
  });
});
