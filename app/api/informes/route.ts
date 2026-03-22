import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from '../../../src/infrastructure/auth/tokens';
import prisma from '../../../src/lib/prisma';

function padNumber(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export async function POST(req: NextRequest) {
  try {
    const authCookie = req.cookies.get('access_token')?.value;
    if (!authCookie) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    const payload = verifyAccessToken(authCookie);
    const userId = payload.sub as string;

    const body = (await req.json()) as {
      projectId: string;
      date: string;
      jornada?: string;
      frenteObra?: string;
      contratista?: string;
      encargadoReporte?: string;
      cargo?: string;
      horaEntrada?: string;
      horaSalida?: string;
      huboSuspension?: boolean;
      motivoSuspension?: string;
      horaSuspension?: string;
      horaReinicio?: string;
      tipoClima?: string;
      horasClima?: number;
      condiciones?: string;
      actividades?: string;
      incidentes?: string;
    };

    const { projectId, date } = body;
    if (!projectId || !date) {
      return NextResponse.json(
        { error: 'Obra (projectId) y fecha son requeridos' },
        { status: 400 },
      );
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, isActive: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Obra no encontrada o inactiva' }, { status: 400 });
    }

    const reportDate = new Date(date);
    if (Number.isNaN(reportDate.getTime())) {
      return NextResponse.json({ error: 'Fecha no válida' }, { status: 400 });
    }
    reportDate.setUTCHours(0, 0, 0, 0);

    const existing = await prisma.informeDiario.findFirst({
      where: { projectId, date: reportDate },
      select: { id: true },
    });

    if (existing) {
      const informe = await prisma.informeDiario.update({
        where: { id: existing.id },
        data: {
          userId, // último usuario que editó
          jornada: body.jornada ?? 'Diurna',
          huboSuspension: body.huboSuspension ?? false,
          motivoSuspension: body.motivoSuspension?.trim() || null,
          horaSuspension: body.horaSuspension?.trim() || null,
          horaReinicio: body.horaReinicio?.trim() || null,
          tipoClima: body.tipoClima?.trim() || null,
          horasClima: typeof body.horasClima === 'number' ? body.horasClima : null,
          frenteObra: body.frenteObra?.trim() || null,
          contratista: body.contratista?.trim() || null,
          encargadoReporte: body.encargadoReporte?.trim() || null,
          cargo: body.cargo?.trim() || null,
          horaEntrada: body.horaEntrada?.trim() || null,
          horaSalida: body.horaSalida?.trim() || null,
          condiciones: body.condiciones?.trim() || null,
          actividades: body.actividades?.trim() || null,
          incidentes: body.incidentes?.trim() || null,
        },
      });
      return NextResponse.json({ informe, upsert: 'updated' }, { status: 200 });
    }

    const maxByProject = await prisma.informeDiario.aggregate({
      where: { projectId },
      _max: { informeConsecutivo: true, centroTrabajoConsecutivo: true },
    });

    const nextInformeConsecutivo = (maxByProject._max.informeConsecutivo ?? 0) + 1;
    const nextCentroTrabajoConsecutivo = (maxByProject._max.centroTrabajoConsecutivo ?? 0) + 1;

    const year = reportDate.getUTCFullYear();
    const informeNo = `IDO-${year}-${padNumber(nextInformeConsecutivo, 3)}`;
    const centroTrabajo = `CT-${padNumber(nextCentroTrabajoConsecutivo, 3)}`;

    const informe = await prisma.informeDiario.create({
      data: {
        userId,
        projectId,
        date: reportDate,
        jornada: body.jornada ?? 'Diurna',
        informeConsecutivo: nextInformeConsecutivo,
        informeNo,
        centroTrabajoConsecutivo: nextCentroTrabajoConsecutivo,
        centroTrabajo,
        huboSuspension: body.huboSuspension ?? false,
        motivoSuspension: body.motivoSuspension?.trim() || null,
        horaSuspension: body.horaSuspension?.trim() || null,
        horaReinicio: body.horaReinicio?.trim() || null,
        tipoClima: body.tipoClima?.trim() || null,
        horasClima: typeof body.horasClima === 'number' ? body.horasClima : null,
        frenteObra: body.frenteObra?.trim() || null,
        contratista: body.contratista?.trim() || null,
        encargadoReporte: body.encargadoReporte?.trim() || null,
        cargo: body.cargo?.trim() || null,
        horaEntrada: body.horaEntrada?.trim() || null,
        horaSalida: body.horaSalida?.trim() || null,
        condiciones: body.condiciones?.trim() || null,
        actividades: body.actividades?.trim() || null,
        incidentes: body.incidentes?.trim() || null,
      },
    });

    return NextResponse.json({ informe, upsert: 'created' }, { status: 201 });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al guardar informe' }, { status: 500 });
  }
}
