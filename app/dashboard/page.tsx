'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  IconHome,
  IconClipboard,
  IconSun,
  IconHardHat,
  IconTruck,
  IconHammer,
  IconAlert,
  IconCamera,
  IconCog,
  IconUsers,
  IconLogout,
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconTrash,
  IconShield,
  IconUserPlus,
  IconBuilding,
  IconMic,
  IconCalendar,
  IconClock,
} from './icons';
import { MENU_KEYS, MENU_LABELS } from '../../src/shared/menuPermissions';

const INFORME_STEPS = [
  { id: 'datos' as const, label: 'Datos generales', Icon: IconClipboard },
  { id: 'jornada' as const, label: 'Jornada y condiciones', Icon: IconSun },
  { id: 'personal' as const, label: 'Personal en obra', Icon: IconHardHat },
  { id: 'equipos' as const, label: 'Equipos y materiales', Icon: IconTruck },
  { id: 'actividades' as const, label: 'Actividades desarrolladas', Icon: IconHammer },
  { id: 'calidad' as const, label: 'Calidad e incidentes', Icon: IconAlert },
  { id: 'evidencias' as const, label: 'Evidencias y cierre', Icon: IconCamera },
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [informeExpanded, setInformeExpanded] = useState(false);
  const [informeDropdownOpen, setInformeDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeSection, setActiveSection] = useState<
    | 'home'
    | 'settings'
    | 'users'
    | 'datos'
    | 'jornada'
    | 'personal'
    | 'equipos'
    | 'actividades'
    | 'calidad'
    | 'evidencias'
  >('home');
  const [usersSubSection, setUsersSubSection] = useState<'crear' | 'administrar' | 'roles'>('crear');
  const [creatingUser, setCreatingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    identification: '',
    email: '',
    name: '',
    role: '',
    password: '',
  });
  const [userMessage, setUserMessage] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [usersList, setUsersList] = useState<{ id: string; identification: string; email: string; name: string; role: string; isActive: boolean }[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [editUser, setEditUser] = useState<{ id: string; identification: string; email: string; name: string; role: string; isActive: boolean } | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', role: '', password: '' });
  const [savingUser, setSavingUser] = useState(false);
  const [roleLabels, setRoleLabels] = useState<{ role: string; label: string }[]>([]);
  const [loadingRoleLabels, setLoadingRoleLabels] = useState(false);
  const [editingRoleLabel, setEditingRoleLabel] = useState<Record<string, string>>({});
  const [savingRoleLabel, setSavingRoleLabel] = useState<string | null>(null);
  const [allowedMenus, setAllowedMenus] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = sessionStorage.getItem('sigocc_allowedMenus');
      if (stored) {
        const parsed = JSON.parse(stored) as string[];
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignorar
    }
    return [];
  });
  const [rolePermissions, setRolePermissions] = useState<{ role: string; label?: string; menuKeys: string[] }[]>([]);
  const [permissionMenuKeys, setPermissionMenuKeys] = useState<string[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [availableRoles, setAvailableRoles] = useState<{ role: string; label: string }[]>([]);
  const [settingsSubSection, setSettingsSubSection] = useState<'obras' | 'contratistas' | 'encargados' | 'cargos'>(
    'obras',
  );
  const [obrasList, setObrasList] = useState<{ id: string; consecutivo: number | null; name: string; code: string; startDate: string | null; endDate: string | null; isActive: boolean }[]>([]);
  const [loadingObras, setLoadingObras] = useState(false);
  const [obraForm, setObraForm] = useState({ name: '', startDate: '', endDate: '' });
  const [creatingObra, setCreatingObra] = useState(false);
  const [obraMessage, setObraMessage] = useState<string | null>(null);
  const [obraError, setObraError] = useState<string | null>(null);
  const [editObra, setEditObra] = useState<{ id: string; consecutivo: number | null; name: string; code: string; startDate: string | null; endDate: string | null } | null>(null);
  const [editObraForm, setEditObraForm] = useState({ name: '', startDate: '', endDate: '' });
  const [savingObra, setSavingObra] = useState(false);
  const [deletingObraId, setDeletingObraId] = useState<string | null>(null);
  const [obrasForInforme, setObrasForInforme] = useState<{ id: string; name: string; code: string }[]>([]);
  const [loadingObrasForInforme, setLoadingObrasForInforme] = useState(false);

  // Catálogos para Datos generales
  const [contratistasOptions, setContratistasOptions] = useState<{ id: string; nombre: string }[]>([]);
  const [encargadosOptions, setEncargadosOptions] = useState<{ id: string; nombre: string }[]>([]);
  const [cargosOptions, setCargosOptions] = useState<{ id: string; nombre: string }[]>([]);
  const [loadingCatalogos, setLoadingCatalogos] = useState(false);

  // Catálogos en Configuración (CRUD)
  const [contratistasAdmin, setContratistasAdmin] = useState<{ id: string; nombre: string }[]>([]);
  const [contratistasNewNombre, setContratistasNewNombre] = useState('');
  const [contratistasSaving, setContratistasSaving] = useState(false);
  const [contratistasError, setContratistasError] = useState<string | null>(null);
  const [editingContratistaId, setEditingContratistaId] = useState<string | null>(null);
  const [editingContratistaNombre, setEditingContratistaNombre] = useState('');
  const [deletingContratistaId, setDeletingContratistaId] = useState<string | null>(null);

  const [encargadosAdmin, setEncargadosAdmin] = useState<{ id: string; nombre: string }[]>([]);
  const [encargadosNewNombre, setEncargadosNewNombre] = useState('');
  const [encargadosSaving, setEncargadosSaving] = useState(false);
  const [encargadosError, setEncargadosError] = useState<string | null>(null);
  const [editingEncargadoId, setEditingEncargadoId] = useState<string | null>(null);
  const [editingEncargadoNombre, setEditingEncargadoNombre] = useState('');
  const [deletingEncargadoId, setDeletingEncargadoId] = useState<string | null>(null);

  const [cargosAdmin, setCargosAdmin] = useState<{ id: string; nombre: string }[]>([]);
  const [cargosNewNombre, setCargosNewNombre] = useState('');
  const [cargosSaving, setCargosSaving] = useState(false);
  const [cargosError, setCargosError] = useState<string | null>(null);
  const [editingCargoId, setEditingCargoId] = useState<string | null>(null);
  const [editingCargoNombre, setEditingCargoNombre] = useState('');
  const [deletingCargoId, setDeletingCargoId] = useState<string | null>(null);
  const [selectedObraId, setSelectedObraIdState] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return sessionStorage.getItem('sigocc_selectedObraId') ?? '';
    } catch {
      return '';
    }
  });
  const setSelectedObraId = (id: string) => {
    setSelectedObraIdState(id);
    try {
      if (id) sessionStorage.setItem('sigocc_selectedObraId', id);
      else sessionStorage.removeItem('sigocc_selectedObraId');
    } catch {
      // ignore
    }
  };
  const [datosGeneralesForm, setDatosGeneralesForm] = useState({
    informeNo: '',
    fechaReporte: '',
    centroTrabajo: '',
    frenteObra: '',
    contratista: '',
    encargadoReporte: '',
    cargo: '',
    horaEntrada: '',
    horaSalida: '',
  });
  const [jornadaForm, setJornadaForm] = useState({
    huboSuspension: false,
    motivoSuspension: '',
    horaSuspension: '',
    horaReinicio: '',
    tipoClima: '',
    horasClima: 0,
  });
  const [savingJornada, setSavingJornada] = useState(false);
  const [jornadaMessage, setJornadaMessage] = useState<string | null>(null);
  const [jornadaError, setJornadaError] = useState<string | null>(null);
  const [personalRows, setPersonalRows] = useState<
    Array<{
      id?: string;
      nombre: string;
      cargo: string;
      subcontratista: string;
      horaEntrada: string;
      horaSalida: string;
    }>
  >([]);
  const [loadingPersonal, setLoadingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [personalMessage, setPersonalMessage] = useState<string | null>(null);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [equiposTab, setEquiposTab] = useState<'maquinaria' | 'ingreso' | 'entregado'>('maquinaria');
  const [equiposRows, setEquiposRows] = useState<
    Array<{
      id?: string;
      descripcion: string;
      placaRef: string;
      propiedad: string;
      estado: string;
      horaIngreso: string;
      horaSalida: string;
      horasTrabajadas: number;
    }>
  >([]);
  const [loadingEquipos, setLoadingEquipos] = useState(false);
  const [savingEquipos, setSavingEquipos] = useState(false);
  const [equiposMessage, setEquiposMessage] = useState<string | null>(null);
  const [equiposError, setEquiposError] = useState<string | null>(null);
  const [savingInforme, setSavingInforme] = useState(false);
  const [informeMessage, setInformeMessage] = useState<string | null>(null);
  const [informeError, setInformeError] = useState<string | null>(null);
  const informeDropdownRef = useRef<HTMLDivElement>(null);

  const evidenciaFileInputRef = useRef<HTMLInputElement>(null);

  const [ingresoRows, setIngresoRows] = useState<
    Array<{
      id?: string;
      proveedor: string;
      tipoMaterial: string;
      noRemision: string;
      unidad: string;
      cantidad: number;
    }>
  >([]);
  const [loadingIngreso, setLoadingIngreso] = useState(false);
  const [savingIngreso, setSavingIngreso] = useState(false);
  const [ingresoMessage, setIngresoMessage] = useState<string | null>(null);
  const [ingresoError, setIngresoError] = useState<string | null>(null);

  const [entregaRows, setEntregaRows] = useState<
    Array<{
      id?: string;
      tipoMaterial: string;
      unidad: string;
      cantidad: number;
      contratista: string;
      firmaRecibido: boolean;
    }>
  >([]);
  const [loadingEntrega, setLoadingEntrega] = useState(false);
  const [savingEntrega, setSavingEntrega] = useState(false);
  const [entregaMessage, setEntregaMessage] = useState<string | null>(null);
  const [entregaError, setEntregaError] = useState<string | null>(null);

  const [actividadRows, setActividadRows] = useState<
    Array<{
      id?: string;
      pk: string;
      abscisado: string;
      itemContractual: string;
      descripcion: string;
      unidadMedida: string;
      observacion: boolean;
      imagenUrl?: string | null;
      largo: number;
      ancho: number;
      altura: number;
      cantidadTotal: number;
    }>
  >([]);
  const [loadingActividad, setLoadingActividad] = useState(false);
  const [savingActividad, setSavingActividad] = useState(false);
  const [actividadMessage, setActividadMessage] = useState<string | null>(null);
  const [actividadError, setActividadError] = useState<string | null>(null);
  const [uploadingActividadImage, setUploadingActividadImage] = useState(false);

  const [calidadTab, setCalidadTab] = useState<'ensayos' | 'danos' | 'noConformidades'>('ensayos');
  const [ensayosRows, setEnsayosRows] = useState<
    Array<{
      id?: string;
      materialActividad: string;
      tipoEnsayo: string;
      idMuestra: string;
      laboratorio: string;
      localizacion: string;
      resultado: string;
      observacion: string;
    }>
  >([]);
  const [loadingEnsayos, setLoadingEnsayos] = useState(false);
  const [savingEnsayos, setSavingEnsayos] = useState(false);
  const [ensayosMessage, setEnsayosMessage] = useState<string | null>(null);
  const [ensayosError, setEnsayosError] = useState<string | null>(null);

  const [danosRows, setDanosRows] = useState<
    Array<{
      id?: string;
      horaReporte: string;
      direccion: string;
      tipoDano: string;
      entidad: string;
      noReporte: string;
      observacion: string;
    }>
  >([]);
  const [loadingDanos, setLoadingDanos] = useState(false);
  const [savingDanos, setSavingDanos] = useState(false);
  const [danosMessage, setDanosMessage] = useState<string | null>(null);
  const [danosError, setDanosError] = useState<string | null>(null);

  const [noConformidadesRows, setNoConformidadesRows] = useState<
    Array<{
      id?: string;
      noConformidad: string;
      detalle: string;
      estado: string;
    }>
  >([]);
  const [loadingNoConformidades, setLoadingNoConformidades] = useState(false);
  const [savingNoConformidades, setSavingNoConformidades] = useState(false);
  const [noConformidadesMessage, setNoConformidadesMessage] = useState<string | null>(null);
  const [noConformidadesError, setNoConformidadesError] = useState<string | null>(null);

  // Evidencias y cierre
  const [registroFotografico, setRegistroFotografico] = useState(false);
  const [evidenciaUrls, setEvidenciaUrls] = useState<string[]>([]);
  const [observacionesGenerales, setObservacionesGenerales] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [responsableDiligenciamiento, setResponsableDiligenciamiento] = useState('');
  const [residenteObra, setResidenteObra] = useState('');
  const [auxiliarIngenieria, setAuxiliarIngenieria] = useState('');
  const [vistoBuenoDirectorObra, setVistoBuenoDirectorObra] = useState('');

  const [loadingEvidencias, setLoadingEvidencias] = useState(false);
  const [savingEvidencias, setSavingEvidencias] = useState(false);
  const [evidenciasMessage, setEvidenciasMessage] = useState<string | null>(null);
  const [evidenciasError, setEvidenciasError] = useState<string | null>(null);
  const [uploadingEvidencia, setUploadingEvidencia] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => {
        if (res.status === 401) {
          try {
            sessionStorage.removeItem('sigocc_allowedMenus');
          } catch {
            // ignorar
          }
          router.push('/');
          return Promise.reject(new Error('No autenticado'));
        }
        return res.ok ? res.json() : Promise.reject(res);
      })
      .then((data: { allowedMenus?: string[] }) => {
        const menus = data.allowedMenus ?? [];
        setAllowedMenus(menus);
        try {
          sessionStorage.removeItem('sigocc_allowedMenus');
        } catch {
          // ignorar
        }
      })
      .catch(() => {
        // Si ya tenemos menús desde login (sessionStorage), no los borramos
        // Solo redirigimos si no hay cookie (401 ya hizo push)
      });
  }, [router]);

  const canSee = (menuKey: string) => allowedMenus.length === 0 || allowedMenus.includes(menuKey);

  useEffect(() => {
    if (activeSection === 'users' && usersSubSection === 'roles') {
      setLoadingPermissions(true);
      fetch('/api/admin/roles/permissions', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { roles?: { role: string; label?: string; menuKeys: string[] }[]; menuKeys?: string[] }) => {
          setRolePermissions(data.roles ?? []);
          setPermissionMenuKeys(data.menuKeys ?? [...MENU_KEYS]);
        })
        .catch(() => {
          setRolePermissions([]);
          setPermissionMenuKeys([...MENU_KEYS]);
        })
        .finally(() => setLoadingPermissions(false));
    }
  }, [activeSection, usersSubSection]);

  useEffect(() => {
    if (activeSection === 'users') {
      fetch('/api/admin/roles', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { roles?: { role: string; label: string }[] }) =>
          setAvailableRoles(data.roles ?? []),
        )
        .catch(() => setAvailableRoles([]));
    }
  }, [activeSection]);

  useEffect(() => {
    if (activeSection === 'settings' && settingsSubSection === 'obras') {
      setLoadingObras(true);
      fetch('/api/admin/obras', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { obras?: { id: string; consecutivo: number | null; name: string; code: string; startDate: string | null; endDate: string | null; isActive: boolean }[] }) =>
          setObrasList(data.obras ?? []),
        )
        .catch(() => setObrasList([]))
        .finally(() => setLoadingObras(false));
    }
  }, [activeSection, settingsSubSection]);

  useEffect(() => {
    if (activeSection !== 'settings') return;

    const load = async () => {
      if (settingsSubSection === 'contratistas') {
        setContratistasError(null);
        try {
          const res = await fetch('/api/admin/catalogos/contratistas', { credentials: 'include' });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? 'Error');
          setContratistasAdmin(Array.isArray(data.items) ? data.items : []);
        } catch (e) {
          setContratistasAdmin([]);
          setContratistasError('Error al cargar contratistas.');
        }
        return;
      }

      if (settingsSubSection === 'encargados') {
        setEncargadosError(null);
        try {
          const res = await fetch('/api/admin/catalogos/encargados', { credentials: 'include' });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? 'Error');
          setEncargadosAdmin(Array.isArray(data.items) ? data.items : []);
        } catch {
          setEncargadosAdmin([]);
          setEncargadosError('Error al cargar encargados.');
        }
        return;
      }

      if (settingsSubSection === 'cargos') {
        setCargosError(null);
        try {
          const res = await fetch('/api/admin/catalogos/cargos', { credentials: 'include' });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? 'Error');
          setCargosAdmin(Array.isArray(data.items) ? data.items : []);
        } catch {
          setCargosAdmin([]);
          setCargosError('Error al cargar cargos.');
        }
      }
    };

    load();
  }, [activeSection, settingsSubSection]);

  useEffect(() => {
    if (
      activeSection === 'datos' ||
      activeSection === 'jornada' ||
      activeSection === 'personal' ||
      activeSection === 'equipos' ||
      activeSection === 'actividades' ||
      activeSection === 'calidad' ||
      activeSection === 'evidencias'
    ) {
      setLoadingObrasForInforme(true);
      fetch('/api/obras', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { obras?: { id: string; name: string; code: string }[] }) => {
          const list = data.obras ?? [];
          setObrasForInforme(list);
          setSelectedObraIdState((current) => {
            if (!current) return current;
            const exists = list.some((o) => o.id === current);
            if (!exists) {
              try {
                sessionStorage.removeItem('sigocc_selectedObraId');
              } catch {
                // ignore
              }
              return '';
            }
            return current;
          });
        })
        .catch(() => setObrasForInforme([]))
        .finally(() => setLoadingObrasForInforme(false));
    }
  }, [activeSection]);

  useEffect(() => {
    if (activeSection === 'datos' && selectedObraId) {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      fetch(
        `/api/informes/next?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        {
        credentials: 'include',
        },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { date?: string; informeNo?: string; centroTrabajo?: string; existing?: boolean; fields?: any }) => {
          setDatosGeneralesForm((prev) => ({
            ...prev,
            fechaReporte: prev.fechaReporte || data.date || prev.fechaReporte,
            informeNo: data.informeNo ?? prev.informeNo,
            centroTrabajo: data.centroTrabajo ?? prev.centroTrabajo,
            ...(data.existing && data.fields ? data.fields : {}),
          }));
          if (data?.fields) {
            setJornadaForm((prev) => ({
              ...prev,
              huboSuspension: Boolean(data.fields.huboSuspension ?? prev.huboSuspension),
              motivoSuspension: String(data.fields.motivoSuspension ?? prev.motivoSuspension ?? ''),
              horaSuspension: String(data.fields.horaSuspension ?? prev.horaSuspension ?? ''),
              horaReinicio: String(data.fields.horaReinicio ?? prev.horaReinicio ?? ''),
              tipoClima: String(data.fields.tipoClima ?? prev.tipoClima ?? ''),
              horasClima: Number(data.fields.horasClima ?? prev.horasClima ?? 0),
            }));
          }
        })
        .catch(() => {
          // ignore
        });
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte]);

  useEffect(() => {
    if (activeSection !== 'datos') return;
    setLoadingCatalogos(true);
    Promise.all([
      fetch('/api/catalogos/contratistas', { credentials: 'include' }).then((r) => (r.ok ? r.json() : Promise.reject(r))),
      fetch('/api/catalogos/encargados', { credentials: 'include' }).then((r) => (r.ok ? r.json() : Promise.reject(r))),
      fetch('/api/catalogos/cargos', { credentials: 'include' }).then((r) => (r.ok ? r.json() : Promise.reject(r))),
    ])
      .then(([cData, eData, carData]: any[]) => {
        setContratistasOptions(Array.isArray(cData.items) ? cData.items : []);
        setEncargadosOptions(Array.isArray(eData.items) ? eData.items : []);
        setCargosOptions(Array.isArray(carData.items) ? carData.items : []);
      })
      .catch(() => {
        setContratistasOptions([]);
        setEncargadosOptions([]);
        setCargosOptions([]);
      })
      .finally(() => setLoadingCatalogos(false));
  }, [activeSection]);

  useEffect(() => {
    if (!datosGeneralesForm.contratista) return;
    if (contratistasOptions.some((x) => x.nombre === datosGeneralesForm.contratista)) return;
    setContratistasOptions((prev) => [{ id: 'local', nombre: datosGeneralesForm.contratista }, ...prev]);
  }, [datosGeneralesForm.contratista, contratistasOptions]);

  useEffect(() => {
    if (!datosGeneralesForm.encargadoReporte) return;
    if (encargadosOptions.some((x) => x.nombre === datosGeneralesForm.encargadoReporte)) return;
    setEncargadosOptions((prev) => [{ id: 'local', nombre: datosGeneralesForm.encargadoReporte }, ...prev]);
  }, [datosGeneralesForm.encargadoReporte, encargadosOptions]);

  useEffect(() => {
    if (!datosGeneralesForm.cargo) return;
    if (cargosOptions.some((x) => x.nombre === datosGeneralesForm.cargo)) return;
    setCargosOptions((prev) => [{ id: 'local', nombre: datosGeneralesForm.cargo }, ...prev]);
  }, [datosGeneralesForm.cargo, cargosOptions]);

  useEffect(() => {
    if (activeSection !== 'calidad' || !selectedObraId) return;
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    if (calidadTab === 'ensayos') {
      setLoadingEnsayos(true);
      fetch(
        `/api/informes/ensayos?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { ensayos?: any[] }) => {
          const list = Array.isArray(data.ensayos) ? data.ensayos : [];
          if (list.length === 0) {
            setEnsayosRows([
              {
                materialActividad: '',
                tipoEnsayo: '',
                idMuestra: '',
                laboratorio: '',
                localizacion: '',
                resultado: '',
                observacion: '',
              },
            ]);
            return;
          }
          setEnsayosRows(
            list.map((e) => ({
              id: e.id,
              materialActividad: e.materialActividad ?? '',
              tipoEnsayo: e.tipoEnsayo ?? '',
              idMuestra: e.idMuestra ?? '',
              laboratorio: e.laboratorio ?? '',
              localizacion: e.localizacion ?? '',
              resultado: e.resultado ?? '',
              observacion: e.observacion ?? '',
            })),
          );
        })
        .catch(() => setEnsayosRows([]))
        .finally(() => setLoadingEnsayos(false));
    }

    if (calidadTab === 'danos') {
      setLoadingDanos(true);
      fetch(
        `/api/informes/danos-redes?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { danos?: any[] }) => {
          const list = Array.isArray(data.danos) ? data.danos : [];
          if (list.length === 0) {
            setDanosRows([
              {
                horaReporte: '',
                direccion: '',
                tipoDano: '',
                entidad: '',
                noReporte: '',
                observacion: '',
              },
            ]);
            return;
          }
          setDanosRows(
            list.map((d) => ({
              id: d.id,
              horaReporte: d.horaReporte ?? '',
              direccion: d.direccion ?? '',
              tipoDano: d.tipoDano ?? '',
              entidad: d.entidad ?? '',
              noReporte: d.noReporte ?? '',
              observacion: d.observacion ?? '',
            })),
          );
        })
        .catch(() => setDanosRows([]))
        .finally(() => setLoadingDanos(false));
    }

    if (calidadTab === 'noConformidades') {
      setLoadingNoConformidades(true);
      fetch(
        `/api/informes/no-conformidades?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { noConformidades?: any[] }) => {
          const list = Array.isArray(data.noConformidades) ? data.noConformidades : [];
          if (list.length === 0) {
            setNoConformidadesRows([
              {
                noConformidad: '',
                detalle: '',
                estado: '',
              },
            ]);
            return;
          }
          setNoConformidadesRows(
            list.map((n) => ({
              id: n.id,
              noConformidad: n.noConformidad ?? '',
              detalle: n.detalle ?? '',
              estado: n.estado ?? '',
            })),
          );
        })
        .catch(() => setNoConformidadesRows([]))
        .finally(() => setLoadingNoConformidades(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte, calidadTab]);

  useEffect(() => {
    if (activeSection !== 'evidencias' || !selectedObraId) return;
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    setLoadingEvidencias(true);
    fetch(
      `/api/informes/evidencias?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
      { credentials: 'include' },
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data: any) => {
        setRegistroFotografico(Boolean(data.registroFotografico));
        setEvidenciaUrls(Array.isArray(data.evidenciaUrls) ? data.evidenciaUrls : []);
        setObservacionesGenerales(data.observacionesGenerales ?? '');
        setObservaciones(data.observaciones ?? '');
        setResponsableDiligenciamiento(data.responsableDiligenciamiento ?? '');
        setResidenteObra(data.residenteObra ?? '');
        setAuxiliarIngenieria(data.auxiliarIngenieria ?? '');
        setVistoBuenoDirectorObra(data.vistoBuenoDirectorObra ?? '');
      })
      .catch(() => {
        // si no hay registro aún, cargamos defaults
        setRegistroFotografico(false);
        setEvidenciaUrls([]);
        setObservacionesGenerales('');
        setObservaciones('');
        setResponsableDiligenciamiento('');
        setResidenteObra('');
        setAuxiliarIngenieria('');
        setVistoBuenoDirectorObra('');
      })
      .finally(() => setLoadingEvidencias(false));
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte]);

  useEffect(() => {
    if (activeSection === 'jornada' && selectedObraId) {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      fetch(
        `/api/informes/next?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { fields?: any }) => {
          if (!data?.fields) return;
          setJornadaForm((prev) => ({
            ...prev,
            huboSuspension: Boolean(data.fields.huboSuspension ?? prev.huboSuspension),
            motivoSuspension: String(data.fields.motivoSuspension ?? prev.motivoSuspension ?? ''),
            horaSuspension: String(data.fields.horaSuspension ?? prev.horaSuspension ?? ''),
            horaReinicio: String(data.fields.horaReinicio ?? prev.horaReinicio ?? ''),
            tipoClima: String(data.fields.tipoClima ?? prev.tipoClima ?? ''),
            horasClima: Number(data.fields.horasClima ?? prev.horasClima ?? 0),
          }));
        })
        .catch(() => {
          // ignore
        });
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte]);

  useEffect(() => {
    if (activeSection === 'personal' && selectedObraId) {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      setLoadingPersonal(true);
      fetch(
        `/api/informes/personal?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { personal?: any[] }) => {
          const list = Array.isArray(data.personal) ? data.personal : [];
          setPersonalRows(
            list.map((p) => ({
              id: p.id,
              nombre: p.nombre ?? '',
              cargo: p.cargo ?? '',
              subcontratista: p.subcontratista ?? '',
              horaEntrada: p.horaEntrada ?? '',
              horaSalida: p.horaSalida ?? '',
            })),
          );
        })
        .catch(() => setPersonalRows([]))
        .finally(() => setLoadingPersonal(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte]);

  useEffect(() => {
    if (activeSection === 'equipos' && selectedObraId && equiposTab === 'maquinaria') {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      setLoadingEquipos(true);
      fetch(
        `/api/informes/equipos?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { equipos?: any[] }) => {
          const list = Array.isArray(data.equipos) ? data.equipos : [];
          setEquiposRows(
            list.map((e) => ({
              id: e.id,
              descripcion: e.descripcion ?? '',
              placaRef: e.placaRef ?? '',
              propiedad: e.propiedad ?? '',
              estado: e.estado ?? '',
              horaIngreso: e.horaIngreso ?? '',
              horaSalida: e.horaSalida ?? '',
              horasTrabajadas: Number(e.horasTrabajadas ?? 0),
            })),
          );
        })
        .catch(() => setEquiposRows([]))
        .finally(() => setLoadingEquipos(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte, equiposTab]);

  useEffect(() => {
    if (activeSection === 'equipos' && selectedObraId && equiposTab === 'ingreso') {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      setLoadingIngreso(true);
      fetch(
        `/api/informes/material-ingresos?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { ingresos?: any[] }) => {
          const list = Array.isArray(data.ingresos) ? data.ingresos : [];
          setIngresoRows(
            list.map((m) => ({
              id: m.id,
              proveedor: m.proveedor ?? '',
              tipoMaterial: m.tipoMaterial ?? '',
              noRemision: m.noRemision ?? '',
              unidad: m.unidad ?? '',
              cantidad: Number(m.cantidad ?? 0),
            })),
          );
        })
        .catch(() => setIngresoRows([]))
        .finally(() => setLoadingIngreso(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte, equiposTab]);

  useEffect(() => {
    if (activeSection === 'equipos' && selectedObraId && equiposTab === 'entregado') {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      setLoadingEntrega(true);
      fetch(
        `/api/informes/material-entregas?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { entregas?: any[] }) => {
          const list = Array.isArray(data.entregas) ? data.entregas : [];
          setEntregaRows(
            list.map((m) => ({
              id: m.id,
              tipoMaterial: m.tipoMaterial ?? '',
              unidad: m.unidad ?? '',
              cantidad: Number(m.cantidad ?? 0),
              contratista: m.contratista ?? '',
              firmaRecibido: Boolean(m.firmaRecibido),
            })),
          );
        })
        .catch(() => setEntregaRows([]))
        .finally(() => setLoadingEntrega(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte, equiposTab]);

  useEffect(() => {
    if (activeSection === 'actividades' && selectedObraId) {
      const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
      setLoadingActividad(true);
      fetch(
        `/api/informes/actividades?projectId=${encodeURIComponent(selectedObraId)}&date=${encodeURIComponent(date)}`,
        { credentials: 'include' },
      )
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { actividades?: any[] }) => {
          const list = Array.isArray(data.actividades) ? data.actividades : [];
          if (list.length === 0) {
            setActividadRows([
              {
                pk: '',
                abscisado: '',
                itemContractual: '',
                descripcion: '',
                unidadMedida: '',
                observacion: false,
                imagenUrl: null,
                largo: 0,
                ancho: 0,
                altura: 0,
                cantidadTotal: 0,
              },
            ]);
            return;
          }
          setActividadRows(
            list.map((a) => ({
              id: a.id,
              pk: a.pk ?? '',
              abscisado: a.abscisado ?? '',
              itemContractual: a.itemContractual ?? '',
              descripcion: a.descripcion ?? '',
              unidadMedida: a.unidadMedida ?? '',
              observacion: Boolean(a.observacion),
              imagenUrl: a.imagenUrl ?? null,
              largo: Number(a.largo ?? 0),
              ancho: Number(a.ancho ?? 0),
              altura: Number(a.altura ?? 0),
              cantidadTotal: Number(a.cantidadTotal ?? 0),
            })),
          );
        })
        .catch(() => setActividadRows([]))
        .finally(() => setLoadingActividad(false));
    }
  }, [activeSection, selectedObraId, datosGeneralesForm.fechaReporte]);

  useEffect(() => {
    if (availableRoles.length > 0 && !availableRoles.some((r) => r.role === userForm.role)) {
      setUserForm((prev) => ({ ...prev, role: availableRoles[0].role }));
    }
  }, [availableRoles]);

  useEffect(() => {
    if (
      activeSection === 'datos' ||
      activeSection === 'jornada' ||
      activeSection === 'personal' ||
      activeSection === 'equipos' ||
      activeSection === 'actividades' ||
      activeSection === 'calidad' ||
      activeSection === 'evidencias'
    ) {
      setDatosGeneralesForm((prev) => {
        if (prev.fechaReporte) return prev;
        const today = new Date().toISOString().slice(0, 10);
        return { ...prev, fechaReporte: today };
      });
    }
  }, [activeSection]);

  useEffect(() => {
    if (activeSection === 'users' && usersSubSection === 'administrar') {
      setLoadingUsers(true);
      fetch('/api/admin/users', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { users?: { id: string; identification: string; email: string; name: string; role: string; isActive: boolean }[] }) =>
          setUsersList(data.users ?? []),
        )
        .catch(() => setUsersList([]))
        .finally(() => setLoadingUsers(false));
    }
  }, [activeSection, usersSubSection]);

  useEffect(() => {
    if (activeSection === 'users' && usersSubSection === 'roles') {
      setLoadingRoleLabels(true);
      fetch('/api/admin/roles', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(res)))
        .then((data: { roles?: { role: string; label: string }[] }) => {
          setRoleLabels(data.roles ?? []);
          setEditingRoleLabel(Object.fromEntries((data.roles ?? []).map((r) => [r.role, r.label])));
        })
        .catch(() => {
          setRoleLabels([]);
          setEditingRoleLabel({});
        })
        .finally(() => setLoadingRoleLabels(false));
    }
  }, [activeSection, usersSubSection]);

  const handlePermissionToggle = (role: string, menuKey: string, checked: boolean) => {
    const roleData = rolePermissions.find((r) => r.role === role);
    const current = roleData?.menuKeys ?? [];
    const next = checked ? [...current, menuKey] : current.filter((k) => k !== menuKey);
    setRolePermissions((prev) =>
      prev.map((r) => (r.role === role ? { ...r, menuKeys: next } : r)),
    );
    setSavingRole(role);
    fetch('/api/admin/roles/permissions', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, menuKeys: next }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .catch(() => {
        setRolePermissions((prev) =>
          prev.map((r) => (r.role === role ? { ...r, menuKeys: current } : r)),
        );
      })
      .finally(() => setSavingRole(null));
  };

  useEffect(() => {
    if (
      allowedMenus.length > 0 &&
      activeSection !== 'home' &&
      !allowedMenus.includes(activeSection)
    ) {
      setActiveSection('home');
    }
  }, [allowedMenus, activeSection]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (informeDropdownRef.current && !informeDropdownRef.current.contains(event.target as Node)) {
        setInformeDropdownOpen(false);
      }
    }
    if (informeDropdownOpen) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [informeDropdownOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error(err);
    } finally {
      setLoggingOut(false);
      router.push('/');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setUserMessage(null);
    setUserError(null);

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setUserError(data.error ?? 'No se pudo crear el usuario');
        return;
      }

      setUserMessage('Usuario creado correctamente.');
      setUserForm({
        identification: '',
        email: '',
        name: '',
        role: availableRoles[0]?.role ?? '',
        password: '',
      });
    } catch (err) {
      console.error(err);
      setUserError('Error de conexión al crear usuario.');
    } finally {
      setCreatingUser(false);
    }
  };

  const openEditUser = (u: { id: string; identification: string; email: string; name: string; role: string; isActive: boolean }) => {
    setEditUser(u);
    setEditForm({ name: u.name, email: u.email, role: u.role, password: '' });
  };

  const saveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSavingUser(true);
    try {
      const body: { name: string; email: string; role: string; password?: string } = {
        name: editForm.name,
        email: editForm.email,
        role: editForm.role,
      };
      if (editForm.password) body.password = editForm.password;
      const res = await fetch(`/api/admin/users/${editUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error ?? 'Error al guardar');
        return;
      }
      setUsersList((prev) => prev.map((x) => (x.id === editUser.id ? { ...x, ...data.user } : x)));
      setEditUser(null);
      setUserMessage('Usuario actualizado.');
      setTimeout(() => setUserMessage(null), 3000);
    } catch {
      setUserError('Error de conexión.');
    } finally {
      setSavingUser(false);
    }
  };

  const toggleUserActive = async (u: { id: string; isActive: boolean }) => {
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      if (!res.ok) return;
      setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, isActive: !u.isActive } : x)));
    } catch {
      // ignore
    }
  };

  const deleteUser = async (u: { id: string; name: string }) => {
    if (!confirm(`¿Eliminar usuario "${u.name}"? Esta acción no se puede deshacer.`)) return;
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) {
        const data = await res.json();
        setUserError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setUsersList((prev) => prev.filter((x) => x.id !== u.id));
      setUserMessage('Usuario eliminado.');
      setTimeout(() => setUserMessage(null), 3000);
    } catch {
      setUserError('Error de conexión.');
    }
  };

  const saveRoleLabel = async (role: string) => {
    const label = editingRoleLabel[role];
    if (label == null) return;
    setSavingRoleLabel(role);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, label }),
      });
      if (res.ok) {
        setRoleLabels((prev) => prev.map((r) => (r.role === role ? { ...r, label } : r)));
        setAvailableRoles((prev) => prev.map((r) => (r.role === role ? { ...r, label } : r)));
      }
    } finally {
      setSavingRoleLabel(null);
    }
  };

  const [newRoleKey, setNewRoleKey] = useState('');
  const [newRoleLabel, setNewRoleLabel] = useState('');
  const [creatingRole, setCreatingRole] = useState(false);
  const [roleMessage, setRoleMessage] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [deletingRole, setDeletingRole] = useState<string | null>(null);

  const createRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRole(true);
    setRoleMessage(null);
    setRoleError(null);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRoleKey.trim(), label: newRoleLabel.trim() || newRoleKey.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoleError(data.error ?? 'No se pudo crear el rol');
        return;
      }
      setRoleLabels((prev) => [...prev, { role: data.role, label: data.label }]);
      setAvailableRoles((prev) => [...prev, { role: data.role, label: data.label }]);
      setEditingRoleLabel((prev) => ({ ...prev, [data.role]: data.label }));
      setRolePermissions((prev) => [...prev, { role: data.role, label: data.label, menuKeys: [] }]);
      setNewRoleKey('');
      setNewRoleLabel('');
      setRoleMessage('Rol creado. Asigna permisos en la tabla inferior.');
      setTimeout(() => setRoleMessage(null), 4000);
    } catch {
      setRoleError('Error de conexión.');
    } finally {
      setCreatingRole(false);
    }
  };

  const deleteRole = async (role: string) => {
    if (!confirm(`¿Eliminar el rol "${role}"? No se puede deshacer. Asegúrese de que ningún usuario tenga este rol.`)) return;
    setDeletingRole(role);
    setRoleError(null);
    try {
      const res = await fetch(`/api/admin/roles?role=${encodeURIComponent(role)}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        setRoleError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setRoleLabels((prev) => prev.filter((r) => r.role !== role));
      setAvailableRoles((prev) => prev.filter((r) => r.role !== role));
      setRolePermissions((prev) => prev.filter((r) => r.role !== role));
      setEditingRoleLabel((prev) => {
        const next = { ...prev };
        delete next[role];
        return next;
      });
      setRoleMessage('Rol eliminado.');
      setTimeout(() => setRoleMessage(null), 3000);
    } catch {
      setRoleError('Error de conexión.');
    } finally {
      setDeletingRole(null);
    }
  };

  const createObra = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingObra(true);
    setObraMessage(null);
    setObraError(null);
    try {
      const res = await fetch('/api/admin/obras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: obraForm.name.trim(),
          startDate: obraForm.startDate || undefined,
          endDate: obraForm.endDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setObraError(data.error ?? 'No se pudo crear la obra');
        return;
      }
      setObrasList((prev) => [...prev, data.obra]);
      setObraForm({ name: '', startDate: '', endDate: '' });
      setObraMessage('Obra creada. El consecutivo y código se asignaron automáticamente.');
      setTimeout(() => setObraMessage(null), 4000);
    } catch {
      setObraError('Error de conexión.');
    } finally {
      setCreatingObra(false);
    }
  };

  const openEditObra = (o: { id: string; name: string; startDate: string | null; endDate: string | null }) => {
    setEditObra(o as typeof editObra);
    setEditObraForm({
      name: o.name,
      startDate: o.startDate ? o.startDate.slice(0, 10) : '',
      endDate: o.endDate ? o.endDate.slice(0, 10) : '',
    });
  };

  const saveEditObra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editObra) return;
    setSavingObra(true);
    setObraError(null);
    try {
      const res = await fetch(`/api/admin/obras/${editObra.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editObraForm.name.trim(),
          startDate: editObraForm.startDate || null,
          endDate: editObraForm.endDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setObraError(data.error ?? 'Error al guardar');
        return;
      }
      setObrasList((prev) => prev.map((x) => (x.id === editObra.id ? { ...x, ...data.obra } : x)));
      setEditObra(null);
      setObraMessage('Obra actualizada.');
      setTimeout(() => setObraMessage(null), 3000);
    } catch {
      setObraError('Error de conexión.');
    } finally {
      setSavingObra(false);
    }
  };

  const deleteObra = async (o: { id: string; name: string }) => {
    if (!confirm(`¿Eliminar la obra "${o.name}"? No se puede deshacer. No debe tener informes asociados.`)) return;
    setDeletingObraId(o.id);
    setObraError(null);
    try {
      const res = await fetch(`/api/admin/obras/${o.id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        setObraError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setObrasList((prev) => prev.filter((x) => x.id !== o.id));
      if (editObra?.id === o.id) setEditObra(null);
      setObraMessage('Obra eliminada.');
      setTimeout(() => setObraMessage(null), 3000);
    } catch {
      setObraError('Error de conexión.');
    } finally {
      setDeletingObraId(null);
    }
  };

  // CRUD Catálogos - Contratistas
  const createContratista = async (e: React.FormEvent) => {
    e.preventDefault();
    setContratistasSaving(true);
    setContratistasError(null);
    try {
      const res = await fetch('/api/admin/catalogos/contratistas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: contratistasNewNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setContratistasError(data.error ?? 'No se pudo crear');
        return;
      }
      setContratistasAdmin((prev) => [...prev, data.item]);
      setContratistasNewNombre('');
    } catch {
      setContratistasError('Error de conexión.');
    } finally {
      setContratistasSaving(false);
    }
  };

  const saveEditContratista = async (id: string) => {
    setContratistasError(null);
    setContratistasSaving(true);
    try {
      const res = await fetch(`/api/admin/catalogos/contratistas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: editingContratistaNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setContratistasError(data.error ?? 'No se pudo guardar');
        return;
      }
      setContratistasAdmin((prev) => prev.map((x) => (x.id === id ? data.item : x)));
      setEditingContratistaId(null);
      setEditingContratistaNombre('');
    } catch {
      setContratistasError('Error de conexión.');
    } finally {
      setContratistasSaving(false);
    }
  };

  const deleteContratista = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar contratista "${nombre}"?`)) return;
    setDeletingContratistaId(id);
    setContratistasError(null);
    try {
      const res = await fetch(`/api/admin/catalogos/contratistas/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        setContratistasError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setContratistasAdmin((prev) => prev.filter((x) => x.id !== id));
      if (editingContratistaId === id) {
        setEditingContratistaId(null);
        setEditingContratistaNombre('');
      }
    } catch {
      setContratistasError('Error de conexión.');
    } finally {
      setDeletingContratistaId(null);
    }
  };

  // CRUD Catálogos - Encargados
  const createEncargado = async (e: React.FormEvent) => {
    e.preventDefault();
    setEncargadosSaving(true);
    setEncargadosError(null);
    try {
      const res = await fetch('/api/admin/catalogos/encargados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: encargadosNewNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setEncargadosError(data.error ?? 'No se pudo crear');
        return;
      }
      setEncargadosAdmin((prev) => [...prev, data.item]);
      setEncargadosNewNombre('');
    } catch {
      setEncargadosError('Error de conexión.');
    } finally {
      setEncargadosSaving(false);
    }
  };

  const saveEditEncargado = async (id: string) => {
    setEncargadosError(null);
    setEncargadosSaving(true);
    try {
      const res = await fetch(`/api/admin/catalogos/encargados/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: editingEncargadoNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setEncargadosError(data.error ?? 'No se pudo guardar');
        return;
      }
      setEncargadosAdmin((prev) => prev.map((x) => (x.id === id ? data.item : x)));
      setEditingEncargadoId(null);
      setEditingEncargadoNombre('');
    } catch {
      setEncargadosError('Error de conexión.');
    } finally {
      setEncargadosSaving(false);
    }
  };

  const deleteEncargado = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar encargado "${nombre}"?`)) return;
    setDeletingEncargadoId(id);
    setEncargadosError(null);
    try {
      const res = await fetch(`/api/admin/catalogos/encargados/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        setEncargadosError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setEncargadosAdmin((prev) => prev.filter((x) => x.id !== id));
      if (editingEncargadoId === id) {
        setEditingEncargadoId(null);
        setEditingEncargadoNombre('');
      }
    } catch {
      setEncargadosError('Error de conexión.');
    } finally {
      setDeletingEncargadoId(null);
    }
  };

  // CRUD Catálogos - Cargos
  const createCargo = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargosSaving(true);
    setCargosError(null);
    try {
      const res = await fetch('/api/admin/catalogos/cargos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: cargosNewNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setCargosError(data.error ?? 'No se pudo crear');
        return;
      }
      setCargosAdmin((prev) => [...prev, data.item]);
      setCargosNewNombre('');
    } catch {
      setCargosError('Error de conexión.');
    } finally {
      setCargosSaving(false);
    }
  };

  const saveEditCargo = async (id: string) => {
    setCargosError(null);
    setCargosSaving(true);
    try {
      const res = await fetch(`/api/admin/catalogos/cargos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: editingCargoNombre.trim() }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        setCargosError(data.error ?? 'No se pudo guardar');
        return;
      }
      setCargosAdmin((prev) => prev.map((x) => (x.id === id ? data.item : x)));
      setEditingCargoId(null);
      setEditingCargoNombre('');
    } catch {
      setCargosError('Error de conexión.');
    } finally {
      setCargosSaving(false);
    }
  };

  const deleteCargo = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar cargo "${nombre}"?`)) return;
    setDeletingCargoId(id);
    setCargosError(null);
    try {
      const res = await fetch(`/api/admin/catalogos/cargos/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        setCargosError(data.error ?? 'No se pudo eliminar');
        return;
      }
      setCargosAdmin((prev) => prev.filter((x) => x.id !== id));
      if (editingCargoId === id) {
        setEditingCargoId(null);
        setEditingCargoNombre('');
      }
    } catch {
      setCargosError('Error de conexión.');
    } finally {
      setDeletingCargoId(null);
    }
  };

  const isInformeSection =
    activeSection === 'datos' ||
    activeSection === 'jornada' ||
    activeSection === 'personal' ||
    activeSection === 'equipos' ||
    activeSection === 'actividades' ||
    activeSection === 'calidad' ||
    activeSection === 'evidencias';

  function computeHorasTotales(entrada: string, salida: string): string {
    if (!entrada || !salida) return '0h 0m';
    const [eh, em] = entrada.split(':').map(Number);
    const [sh, sm] = salida.split(':').map(Number);
    let min = (sh * 60 + sm) - (eh * 60 + em);
    if (min < 0) min += 24 * 60;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${h}h ${m}m`;
  }

  const horasTotalesDisplay = computeHorasTotales(datosGeneralesForm.horaEntrada, datosGeneralesForm.horaSalida);

  const startVoiceCapture = (
    field:
      | 'frenteObra'
      | 'contratista'
      | 'encargadoReporte'
      | 'cargo'
      | 'motivoSuspension',
  ) => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setInformeError('Este navegador no soporta dictado por voz.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'es-CO';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript ?? '';
        const text = String(transcript).trim();
        if (!text) return;
        if (field === 'motivoSuspension') {
          setJornadaForm((prev) => ({ ...prev, motivoSuspension: text }));
          return;
        }
        setDatosGeneralesForm((prev) => ({ ...prev, [field]: text } as any));
      };
      recognition.onerror = () => {
        setInformeError('No se pudo capturar voz. Verifique permisos del micrófono.');
      };
      recognition.start();
    } catch {
      setInformeError('No se pudo iniciar el dictado por voz.');
    }
  };

  const submitDatosGenerales = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedObraId) {
      setInformeError('Seleccione una obra.');
      return;
    }
    setSavingInforme(true);
    setInformeMessage(null);
    setInformeError(null);
    try {
      const res = await fetch('/api/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date: datosGeneralesForm.fechaReporte,
          jornada: 'Diurna',
          frenteObra: datosGeneralesForm.frenteObra || undefined,
          contratista: datosGeneralesForm.contratista || undefined,
          encargadoReporte: datosGeneralesForm.encargadoReporte || undefined,
          cargo: datosGeneralesForm.cargo || undefined,
          horaEntrada: datosGeneralesForm.horaEntrada || undefined,
          horaSalida: datosGeneralesForm.horaSalida || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInformeError(data.error ?? 'No se pudo guardar el informe');
        return;
      }
      setInformeMessage('Informe guardado correctamente.');
      setTimeout(() => setInformeMessage(null), 4000);
    } catch {
      setInformeError('Error de conexión.');
    } finally {
      setSavingInforme(false);
    }
  };

  const submitJornada = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedObraId) {
      setJornadaError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
    setSavingJornada(true);
    setJornadaMessage(null);
    setJornadaError(null);
    try {
      const res = await fetch('/api/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          huboSuspension: jornadaForm.huboSuspension,
          motivoSuspension: jornadaForm.huboSuspension ? jornadaForm.motivoSuspension : undefined,
          horaSuspension: jornadaForm.huboSuspension ? jornadaForm.horaSuspension : undefined,
          horaReinicio: jornadaForm.huboSuspension ? jornadaForm.horaReinicio : undefined,
          tipoClima: jornadaForm.tipoClima || undefined,
          horasClima: Number.isFinite(jornadaForm.horasClima) ? Number(jornadaForm.horasClima) : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJornadaError(data.error ?? 'No se pudo guardar');
        return;
      }
      setJornadaMessage('Jornada y condiciones guardadas.');
      setTimeout(() => setJornadaMessage(null), 3000);
    } catch {
      setJornadaError('Error de conexión.');
    } finally {
      setSavingJornada(false);
    }
  };

  const addPersonalRow = () => {
    setPersonalRows((prev) => [
      ...prev,
      { nombre: '', cargo: '', subcontratista: '', horaEntrada: '', horaSalida: '' },
    ]);
  };

  const removePersonalRow = (idx: number) => {
    setPersonalRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePersonalRow = (idx: number, patch: Partial<(typeof personalRows)[number]>) => {
    setPersonalRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const savePersonal = async () => {
    if (!selectedObraId) {
      setPersonalError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
    setSavingPersonal(true);
    setPersonalMessage(null);
    setPersonalError(null);
    try {
      const res = await fetch('/api/informes/personal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          personal: personalRows.map((r) => ({
            nombre: r.nombre,
            cargo: r.cargo,
            subcontratista: r.subcontratista,
            horaEntrada: r.horaEntrada,
            horaSalida: r.horaSalida,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPersonalError(data.error ?? 'No se pudo guardar');
        return;
      }
      const list = Array.isArray(data.personal) ? data.personal : [];
      setPersonalRows(
        list.map((p: any) => ({
          id: p.id,
          nombre: p.nombre ?? '',
          cargo: p.cargo ?? '',
          subcontratista: p.subcontratista ?? '',
          horaEntrada: p.horaEntrada ?? '',
          horaSalida: p.horaSalida ?? '',
        })),
      );
      setPersonalMessage('Personal guardado.');
      setTimeout(() => setPersonalMessage(null), 2500);
    } catch {
      setPersonalError('Error de conexión.');
    } finally {
      setSavingPersonal(false);
    }
  };

  const addEquipoRow = () => {
    setEquiposRows((prev) => [
      ...prev,
      {
        descripcion: '',
        placaRef: '',
        propiedad: '',
        estado: '',
        horaIngreso: '',
        horaSalida: '',
        horasTrabajadas: 0,
      },
    ]);
  };

  const removeEquipoRow = (idx: number) => {
    setEquiposRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateEquipoRow = (idx: number, patch: Partial<(typeof equiposRows)[number]>) => {
    setEquiposRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const saveEquipos = async () => {
    if (!selectedObraId) {
      setEquiposError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
    setSavingEquipos(true);
    setEquiposMessage(null);
    setEquiposError(null);
    try {
      const res = await fetch('/api/informes/equipos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          equipos: equiposRows.map((e) => ({
            descripcion: e.descripcion,
            placaRef: e.placaRef,
            propiedad: e.propiedad,
            estado: e.estado,
            horaIngreso: e.horaIngreso,
            horaSalida: e.horaSalida,
            horasTrabajadas: Number(e.horasTrabajadas),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEquiposError(data.error ?? 'No se pudo guardar');
        return;
      }
      const list = Array.isArray(data.equipos) ? data.equipos : [];
      setEquiposRows(
        list.map((e: any) => ({
          id: e.id,
          descripcion: e.descripcion ?? '',
          placaRef: e.placaRef ?? '',
          propiedad: e.propiedad ?? '',
          estado: e.estado ?? '',
          horaIngreso: e.horaIngreso ?? '',
          horaSalida: e.horaSalida ?? '',
          horasTrabajadas: Number(e.horasTrabajadas ?? 0),
        })),
      );
      setEquiposMessage('Equipos guardados.');
      setTimeout(() => setEquiposMessage(null), 2500);
    } catch {
      setEquiposError('Error de conexión.');
    } finally {
      setSavingEquipos(false);
    }
  };

  const addIngresoRow = () => {
    setIngresoRows((prev) => [
      ...prev,
      {
        proveedor: '',
        tipoMaterial: '',
        noRemision: '',
        unidad: '',
        cantidad: 0,
      },
    ]);
  };

  const removeIngresoRow = (idx: number) => {
    setIngresoRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateIngresoRow = (idx: number, patch: Partial<(typeof ingresoRows)[number]>) => {
    setIngresoRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const saveIngresos = async () => {
    if (!selectedObraId) {
      setIngresoError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
    setSavingIngreso(true);
    setIngresoMessage(null);
    setIngresoError(null);
    try {
      const res = await fetch('/api/informes/material-ingresos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          ingresos: ingresoRows.map((m) => ({
            proveedor: m.proveedor,
            tipoMaterial: m.tipoMaterial,
            noRemision: m.noRemision,
            unidad: m.unidad,
            cantidad: Number(m.cantidad),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIngresoError(data.error ?? 'No se pudo guardar');
        return;
      }
      const list = Array.isArray(data.ingresos) ? data.ingresos : [];
      setIngresoRows(
        list.map((m: any) => ({
          id: m.id,
          proveedor: m.proveedor ?? '',
          tipoMaterial: m.tipoMaterial ?? '',
          noRemision: m.noRemision ?? '',
          unidad: m.unidad ?? '',
          cantidad: Number(m.cantidad ?? 0),
        })),
      );
      setIngresoMessage('Ingreso de material guardado.');
      setTimeout(() => setIngresoMessage(null), 2500);
    } catch {
      setIngresoError('Error de conexión.');
    } finally {
      setSavingIngreso(false);
    }
  };

  const addEntregaRow = () => {
    setEntregaRows((prev) => [
      ...prev,
      {
        tipoMaterial: '',
        unidad: '',
        cantidad: 0,
        contratista: '',
        firmaRecibido: false,
      },
    ]);
  };

  const removeEntregaRow = (idx: number) => {
    setEntregaRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateEntregaRow = (idx: number, patch: Partial<(typeof entregaRows)[number]>) => {
    setEntregaRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const saveEntregas = async () => {
    if (!selectedObraId) {
      setEntregaError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);
    setSavingEntrega(true);
    setEntregaMessage(null);
    setEntregaError(null);
    try {
      const res = await fetch('/api/informes/material-entregas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          entregas: entregaRows.map((m) => ({
            tipoMaterial: m.tipoMaterial,
            unidad: m.unidad,
            cantidad: Number(m.cantidad),
            contratista: m.contratista,
            firmaRecibido: m.firmaRecibido,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEntregaError(data.error ?? 'No se pudo guardar');
        return;
      }
      const list = Array.isArray(data.entregas) ? data.entregas : [];
      setEntregaRows(
        list.map((m: any) => ({
          id: m.id,
          tipoMaterial: m.tipoMaterial ?? '',
          unidad: m.unidad ?? '',
          cantidad: Number(m.cantidad ?? 0),
          contratista: m.contratista ?? '',
          firmaRecibido: Boolean(m.firmaRecibido),
        })),
      );
      setEntregaMessage('Material entregado guardado.');
      setTimeout(() => setEntregaMessage(null), 2500);
    } catch {
      setEntregaError('Error de conexión.');
    } finally {
      setSavingEntrega(false);
    }
  };

  const addActividadRow = () => {
    setActividadRows((prev) => [
      ...prev,
      {
        pk: '',
        abscisado: '',
        itemContractual: '',
        descripcion: '',
        unidadMedida: '',
        observacion: false,
        imagenUrl: null,
        largo: 0,
        ancho: 0,
        altura: 0,
        cantidadTotal: 0,
      },
    ]);
  };

  const removeActividadRow = (idx: number) => {
    setActividadRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateActividadRow = (
    idx: number,
    patch: Partial<(typeof actividadRows)[number]>,
  ) => {
    setActividadRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        const largo = typeof next.largo === 'number' ? next.largo : Number(next.largo ?? 0);
        const ancho = typeof next.ancho === 'number' ? next.ancho : Number(next.ancho ?? 0);
        const altura = typeof next.altura === 'number' ? next.altura : Number(next.altura ?? 0);
        const cantidadTotal = Number.isFinite(largo * ancho * altura) ? largo * ancho * altura : 0;
        return { ...next, largo, ancho, altura, cantidadTotal };
      }),
    );
  };

  const saveActividades = async () => {
    if (!selectedObraId) {
      setActividadError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    const invalid = actividadRows.some(
      (r) =>
        !r.pk.trim() ||
        !r.abscisado.trim() ||
        !r.itemContractual.trim() ||
        !r.descripcion.trim() ||
        !r.unidadMedida.trim(),
    );
    if (actividadRows.length === 0) {
      setActividadError('Agrega al menos una actividad.');
      return;
    }
    if (invalid) {
      setActividadError('Completa PK, Abscisado, Ítem contractual, Descripción y Unidad de medida.');
      return;
    }

    setSavingActividad(true);
    setActividadMessage(null);
    setActividadError(null);
    try {
      const res = await fetch('/api/informes/actividades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          actividades: actividadRows.map((a) => ({
            pk: a.pk,
            abscisado: a.abscisado,
            itemContractual: a.itemContractual,
            descripcion: a.descripcion,
            unidadMedida: a.unidadMedida,
            observacion: a.observacion,
            imagenUrl: a.imagenUrl ?? null,
            largo: Number(a.largo),
            ancho: Number(a.ancho),
            altura: Number(a.altura),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActividadError(data.error ?? 'No se pudo guardar');
        return;
      }
      const list = Array.isArray(data.actividades) ? data.actividades : [];
      setActividadRows(
        list.map((a: any) => ({
          id: a.id,
          pk: a.pk ?? '',
          abscisado: a.abscisado ?? '',
          itemContractual: a.itemContractual ?? '',
          descripcion: a.descripcion ?? '',
          unidadMedida: a.unidadMedida ?? '',
          observacion: Boolean(a.observacion),
          imagenUrl: a.imagenUrl ?? null,
          largo: Number(a.largo ?? 0),
          ancho: Number(a.ancho ?? 0),
          altura: Number(a.altura ?? 0),
          cantidadTotal: Number(a.cantidadTotal ?? 0),
        })),
      );
      setActividadMessage('Actividades guardadas.');
      setTimeout(() => setActividadMessage(null), 2500);
    } catch {
      setActividadError('Error de conexión.');
    } finally {
      setSavingActividad(false);
    }
  };

  const uploadActividadImagen = async (idx: number, file: File | null) => {
    if (!file) return;
    setUploadingActividadImage(true);
    setActividadError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads/actividad-imagen', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        setActividadError(data?.error ?? 'Error al subir imagen.');
        return;
      }
      updateActividadRow(idx, { imagenUrl: data.url });
      setActividadMessage('Imagen adjunta.');
      setTimeout(() => setActividadMessage(null), 2500);
    } catch {
      setActividadError('Error de conexión.');
    } finally {
      setUploadingActividadImage(false);
    }
  };

  const addEnsayoRow = () => {
    setEnsayosRows((prev) => [
      ...prev,
      {
        materialActividad: '',
        tipoEnsayo: '',
        idMuestra: '',
        laboratorio: '',
        localizacion: '',
        resultado: '',
        observacion: '',
      },
    ]);
  };

  const removeEnsayoRow = (idx: number) => {
    setEnsayosRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateEnsayoRow = (
    idx: number,
    patch: Partial<(typeof ensayosRows)[number]>,
  ) => {
    setEnsayosRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    );
  };

  const saveEnsayos = async () => {
    if (!selectedObraId) {
      setEnsayosError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    if (ensayosRows.length === 0) {
      setEnsayosError('Agrega al menos un ensayo.');
      return;
    }

    const invalid = ensayosRows.some(
      (r) =>
        !r.materialActividad.trim() ||
        !r.tipoEnsayo.trim() ||
        !r.idMuestra.trim() ||
        !r.laboratorio.trim() ||
        !r.localizacion.trim() ||
        !r.resultado.trim(),
    );
    if (invalid) {
      setEnsayosError('Completa: material/actividad, tipo de ensayo, ID muestra, laboratorio, localización y resultado.');
      return;
    }

    setSavingEnsayos(true);
    setEnsayosMessage(null);
    setEnsayosError(null);
    try {
      const res = await fetch('/api/informes/ensayos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          ensayos: ensayosRows.map((e) => ({
            materialActividad: e.materialActividad,
            tipoEnsayo: e.tipoEnsayo,
            idMuestra: e.idMuestra,
            laboratorio: e.laboratorio,
            localizacion: e.localizacion,
            resultado: e.resultado,
            observacion: e.observacion || null,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEnsayosError(data.error ?? 'No se pudo guardar');
        return;
      }

      const list = Array.isArray(data.ensayos) ? data.ensayos : [];
      setEnsayosRows(
        list.map((e: any) => ({
          id: e.id,
          materialActividad: e.materialActividad ?? '',
          tipoEnsayo: e.tipoEnsayo ?? '',
          idMuestra: e.idMuestra ?? '',
          laboratorio: e.laboratorio ?? '',
          localizacion: e.localizacion ?? '',
          resultado: e.resultado ?? '',
          observacion: e.observacion ?? '',
        })),
      );
      setEnsayosMessage('Ensayos guardados.');
      setTimeout(() => setEnsayosMessage(null), 2500);
    } catch {
      setEnsayosError('Error de conexión.');
    } finally {
      setSavingEnsayos(false);
    }
  };

  const addDanoRow = () => {
    setDanosRows((prev) => [
      ...prev,
      {
        horaReporte: '',
        direccion: '',
        tipoDano: '',
        entidad: '',
        noReporte: '',
        observacion: '',
      },
    ]);
  };

  const removeDanoRow = (idx: number) => {
    setDanosRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateDanoRow = (
    idx: number,
    patch: Partial<(typeof danosRows)[number]>,
  ) => {
    setDanosRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    );
  };

  const saveDanos = async () => {
    if (!selectedObraId) {
      setDanosError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    if (danosRows.length === 0) {
      setDanosError('Agrega al menos un daño.');
      return;
    }

    const invalid = danosRows.some(
      (r) =>
        !r.direccion.trim() ||
        !r.tipoDano.trim() ||
        !r.entidad.trim() ||
        !r.noReporte.trim(),
    );
    if (invalid) {
      setDanosError('Completa: dirección, tipo de daño, entidad y no. reporte.');
      return;
    }

    setSavingDanos(true);
    setDanosMessage(null);
    setDanosError(null);
    try {
      const res = await fetch('/api/informes/danos-redes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          danos: danosRows.map((d) => ({
            horaReporte: d.horaReporte || null,
            direccion: d.direccion,
            tipoDano: d.tipoDano,
            entidad: d.entidad,
            noReporte: d.noReporte,
            observacion: d.observacion || null,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setDanosError(data.error ?? 'No se pudo guardar');
        return;
      }

      const list = Array.isArray(data.danos) ? data.danos : [];
      setDanosRows(
        list.map((d: any) => ({
          id: d.id,
          horaReporte: d.horaReporte ?? '',
          direccion: d.direccion ?? '',
          tipoDano: d.tipoDano ?? '',
          entidad: d.entidad ?? '',
          noReporte: d.noReporte ?? '',
          observacion: d.observacion ?? '',
        })),
      );
      setDanosMessage('Daños guardados.');
      setTimeout(() => setDanosMessage(null), 2500);
    } catch {
      setDanosError('Error de conexión.');
    } finally {
      setSavingDanos(false);
    }
  };

  const addNoConformidadRow = () => {
    setNoConformidadesRows((prev) => [
      ...prev,
      {
        noConformidad: '',
        detalle: '',
        estado: '',
      },
    ]);
  };

  const removeNoConformidadRow = (idx: number) => {
    setNoConformidadesRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateNoConformidadRow = (
    idx: number,
    patch: Partial<(typeof noConformidadesRows)[number]>,
  ) => {
    setNoConformidadesRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    );
  };

  const saveNoConformidades = async () => {
    if (!selectedObraId) {
      setNoConformidadesError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    if (noConformidadesRows.length === 0) {
      setNoConformidadesError('Agrega al menos una no conformidad.');
      return;
    }

    const invalid = noConformidadesRows.some(
      (r) => !r.noConformidad.trim() || !r.detalle.trim() || !r.estado.trim(),
    );
    if (invalid) {
      setNoConformidadesError('Completa No. no conformidad, Detalle y Estado.');
      return;
    }

    setSavingNoConformidades(true);
    setNoConformidadesMessage(null);
    setNoConformidadesError(null);
    try {
      const res = await fetch('/api/informes/no-conformidades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          noConformidades: noConformidadesRows.map((n) => ({
            noConformidad: n.noConformidad,
            detalle: n.detalle,
            estado: n.estado,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNoConformidadesError(data.error ?? 'No se pudo guardar');
        return;
      }

      const list = Array.isArray(data.noConformidades) ? data.noConformidades : [];
      setNoConformidadesRows(
        list.map((n: any) => ({
          id: n.id,
          noConformidad: n.noConformidad ?? '',
          detalle: n.detalle ?? '',
          estado: n.estado ?? '',
        })),
      );
      setNoConformidadesMessage('No conformidades guardadas.');
      setTimeout(() => setNoConformidadesMessage(null), 2500);
    } catch {
      setNoConformidadesError('Error de conexión.');
    } finally {
      setSavingNoConformidades(false);
    }
  };

  const saveEvidencias = async () => {
    if (!selectedObraId) {
      setEvidenciasError('Seleccione una obra.');
      return;
    }
    const date = datosGeneralesForm.fechaReporte || new Date().toISOString().slice(0, 10);

    if (registroFotografico && evidenciaUrls.length === 0) {
      setEvidenciasError('Si marcaste “Sí”, debes cargar al menos una foto.');
      return;
    }

    setSavingEvidencias(true);
    setEvidenciasMessage(null);
    setEvidenciasError(null);
    try {
      const res = await fetch('/api/informes/evidencias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedObraId,
          date,
          jornada: 'Diurna',
          registroFotografico,
          observacionesGenerales,
          observaciones,
          responsableDiligenciamiento,
          residenteObra,
          auxiliarIngenieria,
          vistoBuenoDirectorObra,
          evidenciaUrls,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEvidenciasError(data?.error ?? 'No se pudo guardar');
        return;
      }

      setEvidenciasMessage('Evidencias y cierre guardados.');
      setTimeout(() => setEvidenciasMessage(null), 2500);
    } catch {
      setEvidenciasError('Error de conexión.');
    } finally {
      setSavingEvidencias(false);
    }
  };

  const uploadEvidenciasFotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setEvidenciasError(null);

    const list = Array.from(files);
    const valid = list.filter((f) => {
      const okType = ['image/jpeg', 'image/jpg', 'image/png'].includes(f.type);
      const okSize = f.size <= 5 * 1024 * 1024;
      return okType && okSize;
    });

    if (valid.length !== list.length) {
      setEvidenciasError('Revisa formatos (JPG/PNG) y tamaño máximo (5MB).');
    }

    if (valid.length === 0) return;

    setUploadingEvidencia(true);
    try {
      for (const f of valid) {
        const formData = new FormData();
        formData.append('file', f);
        const res = await fetch('/api/uploads/evidencia-foto', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data?.url) {
          setEvidenciasError(data?.error ?? 'Error al subir imagen.');
          continue;
        }
        setEvidenciaUrls((prev) => [...prev, String(data.url)]);
      }

      if (valid.length > 0) {
        setRegistroFotografico(true);
      }
    } catch {
      setEvidenciasError('Error de conexión.');
    } finally {
      setUploadingEvidencia(false);
    }
  };

  const removeEvidenciaUrl = (idx: number) => {
    setEvidenciaUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="shell">
      <header className="topbar">
        <button
          className="topbar-menu-button"
          aria-label="Abrir menú"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
          <span />
        </button>

        <div className="topbar-brand">
          <span className="topbar-title">SIGOCC Camacon</span>
          <span className="topbar-subtitle">
            {activeSection === 'home'
              ? 'Panel principal'
              : activeSection === 'settings'
              ? 'Configuración general'
              : activeSection === 'users'
              ? 'Gestión de usuarios'
              : 'Informe diario de obra'}
          </span>
        </div>

        <nav className="topbar-nav-desktop">
          {canSee('home') && (
            <button
              type="button"
              className={`topbar-link ${activeSection === 'home' ? 'topbar-link-active' : ''}`}
              onClick={() => setActiveSection('home')}
            >
              <IconHome />
              <span>Inicio</span>
            </button>
          )}
          {(canSee('datos') || canSee('jornada') || canSee('personal') || canSee('equipos') || canSee('actividades') || canSee('calidad') || canSee('evidencias')) && (
            <div className="topbar-dropdown-wrap" ref={informeDropdownRef}>
              <button
                type="button"
                className={`topbar-link ${
                  isInformeSection ? 'topbar-link-active' : ''
                } ${informeDropdownOpen ? 'topbar-link-open' : ''}`}
                onClick={() => setInformeDropdownOpen(!informeDropdownOpen)}
                aria-expanded={informeDropdownOpen}
                aria-haspopup="true"
              >
                <IconClipboard />
                <span>Informe diario</span>
                <IconChevronDown open={informeDropdownOpen} />
              </button>
              {informeDropdownOpen && (
                <div className="topbar-dropdown" role="menu">
                  {INFORME_STEPS.filter((s) => canSee(s.id)).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      className={`topbar-dropdown-item ${activeSection === id ? 'topbar-dropdown-item-active' : ''}`}
                      onClick={() => {
                        setActiveSection(id);
                        setInformeDropdownOpen(false);
                      }}
                    >
                      <Icon />
                      <span>{label}</span>
                      <IconChevronRight />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {canSee('settings') && (
            <button
              type="button"
              className={`topbar-link ${activeSection === 'settings' ? 'topbar-link-active' : ''}`}
              onClick={() => setActiveSection('settings')}
            >
              <IconCog />
              <span>Configuración</span>
            </button>
          )}
          {canSee('users') && (
            <button
              type="button"
              className={`topbar-link ${activeSection === 'users' ? 'topbar-link-active' : ''}`}
              onClick={() => setActiveSection('users')}
            >
              <IconUsers />
              <span>Usuarios</span>
            </button>
          )}
          <button
            type="button"
            className="topbar-link topbar-link-danger"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <IconLogout />
            <span>{loggingOut ? 'Saliendo...' : 'Cerrar sesión'}</span>
          </button>
        </nav>
      </header>

      {menuOpen && (
        <nav className="nav-drawer" aria-label="Menú principal">
          <div className="nav-drawer-inner">
            {canSee('home') && (
              <button
                type="button"
                className={`nav-item ${activeSection === 'home' ? 'nav-item-active' : ''}`}
                onClick={() => {
                  setActiveSection('home');
                  setMenuOpen(false);
                }}
              >
                <IconHome />
                <span>Inicio</span>
                <IconChevronRight />
              </button>
            )}

            {(canSee('datos') || canSee('jornada') || canSee('personal') || canSee('equipos') || canSee('actividades') || canSee('calidad') || canSee('evidencias')) && (
              <div className="nav-section">
                <button
                  type="button"
                  className={`nav-section-header ${informeExpanded ? 'nav-section-header-open' : ''}`}
                  onClick={() => setInformeExpanded(!informeExpanded)}
                  aria-expanded={informeExpanded}
                >
                  <IconClipboard />
                  <span>Informe diario</span>
                  <IconChevronDown open={informeExpanded} />
                </button>
                {informeExpanded && (
                  <div className="nav-sublist" role="menu">
                    {INFORME_STEPS.filter((s) => canSee(s.id)).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="menuitem"
                        className={`nav-sublist-item ${activeSection === id ? 'nav-sublist-item-active' : ''}`}
                        onClick={() => {
                          setActiveSection(id);
                          setMenuOpen(false);
                        }}
                      >
                        <Icon />
                        <span>{label}</span>
                        <IconChevronRight />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {canSee('settings') && (
              <button
                type="button"
                className={`nav-item ${activeSection === 'settings' ? 'nav-item-active' : ''}`}
                onClick={() => {
                  setActiveSection('settings');
                  setMenuOpen(false);
                }}
              >
                <IconCog />
                <span>Configuración</span>
                <IconChevronRight />
              </button>
            )}
            {canSee('users') && (
              <button
                type="button"
                className={`nav-item ${activeSection === 'users' ? 'nav-item-active' : ''}`}
                onClick={() => {
                  setActiveSection('users');
                  setMenuOpen(false);
                }}
              >
                <IconUsers />
                <span>Usuarios</span>
                <IconChevronRight />
              </button>
            )}
            <button
              type="button"
              className="nav-item nav-item-danger"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <IconLogout />
              <span>{loggingOut ? 'Saliendo...' : 'Cerrar sesión'}</span>
              <IconChevronRight />
            </button>
          </div>
        </nav>
      )}

      <main className="shell-main">
        {activeSection === 'home' && (
          <section className="shell-card">
            <h1 className="shell-title">Bienvenido al panel de obra</h1>
            <p className="shell-text">
              Desde aquí vas a poder acceder a informes diarios, inventario, personal de obra y más
              módulos que iremos activando.
            </p>
            <p className="shell-text-muted">
              Esta pantalla está optimizada para móviles: la barra superior se convierte en menú
              tipo hamburguesa para que puedas usarla cómodamente en campo.
            </p>
          </section>
        )}

        {activeSection === 'settings' && (
          <section className="shell-card shell-card-wide">
            <h1 className="shell-title">Configuración general</h1>
            <p className="shell-text">
              Los <strong>roles y permisos</strong> se gestionan en <strong>Usuarios → Administrar roles</strong>.
              Aquí se gestionan las <strong>obras</strong>; todos los registros pertenecen a una obra.
            </p>
            <div className="users-tabs">
              <button
                type="button"
                className={`users-tab ${settingsSubSection === 'obras' ? 'users-tab-active' : ''}`}
                onClick={() => setSettingsSubSection('obras')}
              >
                <IconBuilding />
                Obras
              </button>
              <button
                type="button"
                className={`users-tab ${settingsSubSection === 'contratistas' ? 'users-tab-active' : ''}`}
                onClick={() => setSettingsSubSection('contratistas')}
              >
                <IconUsers />
                Contratistas
              </button>
              <button
                type="button"
                className={`users-tab ${settingsSubSection === 'encargados' ? 'users-tab-active' : ''}`}
                onClick={() => setSettingsSubSection('encargados')}
              >
                <IconHardHat />
                Encargados
              </button>
              <button
                type="button"
                className={`users-tab ${settingsSubSection === 'cargos' ? 'users-tab-active' : ''}`}
                onClick={() => setSettingsSubSection('cargos')}
              >
                <IconCog />
                Cargos
              </button>
            </div>

            {settingsSubSection === 'obras' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Crear obra</h2>
                <p className="shell-text">
                  El <strong>consecutivo</strong> y el <strong>código</strong> (ej. OB-0001) se asignan automáticamente.
                </p>
                {obraMessage && <p className="feedback feedback-success">{obraMessage}</p>}
                {obraError && <p className="feedback feedback-error">{obraError}</p>}
                <form className="auth-form" onSubmit={createObra} style={{ marginBottom: '1.5rem' }}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="obra-name">Nombre de la obra</label>
                    <input
                      id="obra-name"
                      className="form-input"
                      type="text"
                      required
                      value={obraForm.name}
                      onChange={(e) => setObraForm({ ...obraForm, name: e.target.value })}
                    />
                  </div>
                  <div className="form-row-2">
                    <div className="form-field">
                      <label className="form-label" htmlFor="obra-start">Fecha inicio</label>
                      <input
                        id="obra-start"
                        className="form-input"
                        type="date"
                        value={obraForm.startDate}
                        onChange={(e) => setObraForm({ ...obraForm, startDate: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="obra-end">Fecha fin</label>
                      <input
                        id="obra-end"
                        className="form-input"
                        type="date"
                        value={obraForm.endDate}
                        onChange={(e) => setObraForm({ ...obraForm, endDate: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn-primary" disabled={creatingObra}>
                    {creatingObra ? 'Creando...' : 'Crear obra'}
                  </button>
                </form>

                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Listado de obras</h2>
                <p className="shell-text">
                  Editar o eliminar obras. No se puede eliminar una obra que tenga informes asociados.
                </p>
                {loadingObras ? (
                  <p className="shell-text-muted">Cargando obras...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>Consec.</th>
                          <th>Código</th>
                          <th>Nombre</th>
                          <th>Inicio</th>
                          <th>Fin</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {obrasList.map((o) => (
                          <tr key={o.id}>
                            <td>{o.consecutivo ?? '—'}</td>
                            <td>{o.code}</td>
                            <td>{o.name}</td>
                            <td>{o.startDate ? new Date(o.startDate).toLocaleDateString('es') : '—'}</td>
                            <td>{o.endDate ? new Date(o.endDate).toLocaleDateString('es') : '—'}</td>
                            <td>
                              <div className="users-table-actions">
                                <button type="button" onClick={() => openEditObra(o)} aria-label="Editar">
                                  <IconEdit /> Editar
                                </button>
                                <button
                                  type="button"
                                  className="danger"
                                  disabled={deletingObraId === o.id}
                                  onClick={() => deleteObra(o)}
                                  aria-label="Eliminar"
                                >
                                  <IconTrash /> Eliminar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {obrasList.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>No hay obras. Crea una arriba.</p>
                    )}
                  </div>
                )}

                {editObra && (
                  <div role="dialog" aria-modal="true" aria-labelledby="edit-obra-title" style={{ marginTop: '1.5rem', padding: '1.25rem', background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
                    <h3 id="edit-obra-title" className="shell-title" style={{ marginBottom: '0.75rem' }}>Editar obra</h3>
                    <form onSubmit={saveEditObra}>
                      <div className="form-field">
                        <label className="form-label">Consecutivo / Código</label>
                        <input
                          className="form-input"
                          type="text"
                          value={`${editObra.consecutivo ?? '—'} · ${editObra.code}`}
                          readOnly
                          disabled
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Nombre</label>
                        <input
                          className="form-input"
                          type="text"
                          required
                          value={editObraForm.name}
                          onChange={(e) => setEditObraForm({ ...editObraForm, name: e.target.value })}
                        />
                      </div>
                      <div className="form-row-2">
                        <div className="form-field">
                          <label className="form-label">Fecha inicio</label>
                          <input
                            className="form-input"
                            type="date"
                            value={editObraForm.startDate}
                            onChange={(e) => setEditObraForm({ ...editObraForm, startDate: e.target.value })}
                          />
                        </div>
                        <div className="form-field">
                          <label className="form-label">Fecha fin</label>
                          <input
                            className="form-input"
                            type="date"
                            value={editObraForm.endDate}
                            onChange={(e) => setEditObraForm({ ...editObraForm, endDate: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="form-actions-row">
                        <button type="submit" className="btn-primary" disabled={savingObra}>
                          {savingObra ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button type="button" className="btn-cancel" onClick={() => setEditObra(null)}>
                          Cancelar
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </>
            )}

            {settingsSubSection === 'contratistas' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Contratistas</h2>
                <p className="shell-text">Crea, edita y elimina contratistas para seleccionarlos en el informe diario.</p>
                {contratistasError && <p className="feedback feedback-error">{contratistasError}</p>}

                <form className="auth-form" onSubmit={createContratista} style={{ marginBottom: '1.5rem' }}>
                  <div className="form-field">
                    <label className="form-label">Nombre del contratista</label>
                    <input
                      className="form-input"
                      type="text"
                      required
                      value={contratistasNewNombre}
                      onChange={(e) => setContratistasNewNombre(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={contratistasSaving} style={{ marginTop: '0.75rem' }}>
                    {contratistasSaving ? 'Creando...' : 'Crear contratista'}
                  </button>
                </form>

                <h2 className="shell-title" style={{ fontSize: '1.1rem' }}>Listado</h2>
                {contratistasAdmin.length === 0 ? (
                  <p className="shell-text-muted" style={{ padding: '1rem' }}>No hay contratistas.</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>Nombre</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contratistasAdmin.map((c) => (
                          <tr key={c.id}>
                            <td>
                              {editingContratistaId === c.id ? (
                                <input
                                  className="form-input"
                                  type="text"
                                  value={editingContratistaNombre}
                                  onChange={(e) => setEditingContratistaNombre(e.target.value)}
                                />
                              ) : (
                                c.nombre
                              )}
                            </td>
                            <td>
                              {editingContratistaId === c.id ? (
                                <div className="users-table-actions">
                                  <button type="button" disabled={contratistasSaving} onClick={() => saveEditContratista(c.id)}>
                                    {contratistasSaving ? 'Guardando...' : 'Guardar'}
                                  </button>
                                  <button type="button" className="btn-cancel" onClick={() => { setEditingContratistaId(null); setEditingContratistaNombre(''); }}>
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <div className="users-table-actions">
                                  <button type="button" onClick={() => { setEditingContratistaId(c.id); setEditingContratistaNombre(c.nombre); }}>
                                    <IconEdit /> Editar
                                  </button>
                                  <button type="button" className="danger" disabled={deletingContratistaId === c.id} onClick={() => deleteContratista(c.id, c.nombre)}>
                                    <IconTrash /> Eliminar
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {settingsSubSection === 'encargados' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Encargados</h2>
                <p className="shell-text">Crea, edita y elimina encargados para seleccionarlos como encargado de reporte.</p>
                {encargadosError && <p className="feedback feedback-error">{encargadosError}</p>}

                <form className="auth-form" onSubmit={createEncargado} style={{ marginBottom: '1.5rem' }}>
                  <div className="form-field">
                    <label className="form-label">Nombre del encargado</label>
                    <input
                      className="form-input"
                      type="text"
                      required
                      value={encargadosNewNombre}
                      onChange={(e) => setEncargadosNewNombre(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={encargadosSaving} style={{ marginTop: '0.75rem' }}>
                    {encargadosSaving ? 'Creando...' : 'Crear encargado'}
                  </button>
                </form>

                <h2 className="shell-title" style={{ fontSize: '1.1rem' }}>Listado</h2>
                {encargadosAdmin.length === 0 ? (
                  <p className="shell-text-muted" style={{ padding: '1rem' }}>No hay encargados.</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>Nombre</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {encargadosAdmin.map((c) => (
                          <tr key={c.id}>
                            <td>
                              {editingEncargadoId === c.id ? (
                                <input
                                  className="form-input"
                                  type="text"
                                  value={editingEncargadoNombre}
                                  onChange={(e) => setEditingEncargadoNombre(e.target.value)}
                                />
                              ) : (
                                c.nombre
                              )}
                            </td>
                            <td>
                              {editingEncargadoId === c.id ? (
                                <div className="users-table-actions">
                                  <button type="button" disabled={encargadosSaving} onClick={() => saveEditEncargado(c.id)}>
                                    {encargadosSaving ? 'Guardando...' : 'Guardar'}
                                  </button>
                                  <button type="button" className="btn-cancel" onClick={() => { setEditingEncargadoId(null); setEditingEncargadoNombre(''); }}>
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <div className="users-table-actions">
                                  <button type="button" onClick={() => { setEditingEncargadoId(c.id); setEditingEncargadoNombre(c.nombre); }}>
                                    <IconEdit /> Editar
                                  </button>
                                  <button type="button" className="danger" disabled={deletingEncargadoId === c.id} onClick={() => deleteEncargado(c.id, c.nombre)}>
                                    <IconTrash /> Eliminar
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {settingsSubSection === 'cargos' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Cargos</h2>
                <p className="shell-text">Crea, edita y elimina cargos para seleccionarlos como cargo del encargado.</p>
                {cargosError && <p className="feedback feedback-error">{cargosError}</p>}

                <form className="auth-form" onSubmit={createCargo} style={{ marginBottom: '1.5rem' }}>
                  <div className="form-field">
                    <label className="form-label">Nombre del cargo</label>
                    <input
                      className="form-input"
                      type="text"
                      required
                      value={cargosNewNombre}
                      onChange={(e) => setCargosNewNombre(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={cargosSaving} style={{ marginTop: '0.75rem' }}>
                    {cargosSaving ? 'Creando...' : 'Crear cargo'}
                  </button>
                </form>

                <h2 className="shell-title" style={{ fontSize: '1.1rem' }}>Listado</h2>
                {cargosAdmin.length === 0 ? (
                  <p className="shell-text-muted" style={{ padding: '1rem' }}>No hay cargos.</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>Nombre</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cargosAdmin.map((c) => (
                          <tr key={c.id}>
                            <td>
                              {editingCargoId === c.id ? (
                                <input
                                  className="form-input"
                                  type="text"
                                  value={editingCargoNombre}
                                  onChange={(e) => setEditingCargoNombre(e.target.value)}
                                />
                              ) : (
                                c.nombre
                              )}
                            </td>
                            <td>
                              {editingCargoId === c.id ? (
                                <div className="users-table-actions">
                                  <button type="button" disabled={cargosSaving} onClick={() => saveEditCargo(c.id)}>
                                    {cargosSaving ? 'Guardando...' : 'Guardar'}
                                  </button>
                                  <button type="button" className="btn-cancel" onClick={() => { setEditingCargoId(null); setEditingCargoNombre(''); }}>
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <div className="users-table-actions">
                                  <button type="button" onClick={() => { setEditingCargoId(c.id); setEditingCargoNombre(c.nombre); }}>
                                    <IconEdit /> Editar
                                  </button>
                                  <button type="button" className="danger" disabled={deletingCargoId === c.id} onClick={() => deleteCargo(c.id, c.nombre)}>
                                    <IconTrash /> Eliminar
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeSection === 'users' && (
          <section className="shell-card shell-card-wide">
            <h1 className="shell-title">Gestión de usuarios</h1>
            <p className="shell-text">
              Crear usuarios, administrar la lista o editar roles y permisos. Solo SUPER ADMIN puede
              gestionar esta sección.
            </p>
            <div className="users-tabs">
              <button
                type="button"
                className={`users-tab ${usersSubSection === 'crear' ? 'users-tab-active' : ''}`}
                onClick={() => setUsersSubSection('crear')}
              >
                <IconUserPlus />
                Crear usuario
              </button>
              <button
                type="button"
                className={`users-tab ${usersSubSection === 'administrar' ? 'users-tab-active' : ''}`}
                onClick={() => setUsersSubSection('administrar')}
              >
                <IconUsers />
                Administrar usuarios
              </button>
              <button
                type="button"
                className={`users-tab ${usersSubSection === 'roles' ? 'users-tab-active' : ''}`}
                onClick={() => setUsersSubSection('roles')}
              >
                <IconShield />
                Administrar roles
              </button>
            </div>

            {usersSubSection === 'crear' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Crear usuario y asignar rol</h2>
                <p className="shell-text">
                  Completa los datos del colaborador. Solo SUPER ADMIN puede crear nuevos accesos.
                </p>
                <form className="auth-form" onSubmit={handleCreateUser}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="u-identification">Número de identificación</label>
                    <input
                      id="u-identification"
                      className="form-input"
                      type="text"
                      inputMode="numeric"
                      required
                      value={userForm.identification}
                      onChange={(e) => setUserForm({ ...userForm, identification: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="u-name">Nombre completo</label>
                    <input
                      id="u-name"
                      className="form-input"
                      type="text"
                      required
                      value={userForm.name}
                      onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="u-email">Correo electrónico</label>
                    <input
                      id="u-email"
                      className="form-input"
                      type="email"
                      required
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="u-role">Rol</label>
                    <select
                      id="u-role"
                      className="form-input"
                      value={userForm.role}
                      onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    >
                      {availableRoles.map((r) => (
                        <option key={r.role} value={r.role}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="u-password">Contraseña inicial</label>
                    <input
                      id="u-password"
                      className="form-input"
                      type="password"
                      required
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={creatingUser || !userForm.role}>
                    {creatingUser ? 'Creando usuario...' : 'Crear usuario'}
                  </button>
                </form>
              </>
            )}

            {usersSubSection === 'administrar' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Listado de usuarios</h2>
                <p className="shell-text">
                  Editar datos, inactivar o eliminar usuarios. No puede eliminar su propio usuario.
                </p>
                {userMessage && <p className="feedback feedback-success">{userMessage}</p>}
                {userError && <p className="feedback feedback-error">{userError}</p>}
                {loadingUsers ? (
                  <p className="shell-text-muted">Cargando usuarios...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>Identificación</th>
                          <th>Nombre</th>
                          <th>Correo</th>
                          <th>Rol</th>
                          <th>Estado</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersList.map((u) => (
                          <tr key={u.id}>
                            <td>{u.identification}</td>
                            <td>{u.name}</td>
                            <td>{u.email}</td>
                            <td>{availableRoles.find((r) => r.role === u.role)?.label ?? u.role}</td>
                            <td>
                              <span className={u.isActive ? 'users-badge-active' : 'users-badge-inactive'}>
                                {u.isActive ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              <div className="users-table-actions">
                                <button type="button" onClick={() => openEditUser(u)} aria-label="Editar">
                                  <IconEdit /> Editar
                                </button>
                                <button type="button" onClick={() => toggleUserActive(u)}>
                                  {u.isActive ? 'Inactivar' : 'Activar'}
                                </button>
                                <button type="button" className="danger" onClick={() => deleteUser(u)} aria-label="Eliminar">
                                  <IconTrash /> Eliminar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {usersList.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>No hay usuarios para mostrar.</p>
                    )}
                  </div>
                )}
                {editUser && (
                  <div role="dialog" aria-modal="true" aria-labelledby="edit-user-title" style={{ marginTop: '1.5rem', padding: '1.25rem', background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
                    <h3 id="edit-user-title" className="shell-title" style={{ marginBottom: '0.75rem' }}>Editar usuario</h3>
                    <form onSubmit={saveEditUser}>
                      <div className="form-field">
                        <label className="form-label">Identificación</label>
                        <input className="form-input" type="text" value={editUser.identification} readOnly disabled />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Nombre</label>
                        <input
                          className="form-input"
                          type="text"
                          required
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Correo</label>
                        <input
                          className="form-input"
                          type="email"
                          required
                          value={editForm.email}
                          onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Rol</label>
                        <select
                          className="form-input"
                          value={editForm.role}
                          onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                        >
                          {availableRoles.map((r) => (
                            <option key={r.role} value={r.role}>{r.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-field">
                        <label className="form-label">Nueva contraseña (dejar en blanco para no cambiar)</label>
                        <input
                          className="form-input"
                          type="password"
                          value={editForm.password}
                          onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        />
                      </div>
                      <div className="form-actions-row">
                        <button type="submit" className="btn-primary" disabled={savingUser}>
                          {savingUser ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button type="button" className="btn-cancel" onClick={() => setEditUser(null)}>
                          Cancelar
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </>
            )}

            {usersSubSection === 'roles' && (
              <>
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Crear rol</h2>
                <p className="shell-text">
                  La clave debe ser única (letras, números, guión bajo). El nombre es el texto que verán los usuarios.
                </p>
                {roleMessage && <p className="feedback feedback-success">{roleMessage}</p>}
                {roleError && <p className="feedback feedback-error">{roleError}</p>}
                <form className="auth-form" style={{ marginBottom: '1.5rem' }} onSubmit={createRole}>
                  <div className="form-row-inline">
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="new-role-key">Clave del rol</label>
                      <input
                        id="new-role-key"
                        className="form-input"
                        type="text"
                        placeholder="EJ. SUPERVISOR"
                        value={newRoleKey}
                        onChange={(e) => setNewRoleKey(e.target.value.toUpperCase())}
                      />
                    </div>
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="new-role-label">Nombre a mostrar</label>
                      <input
                        id="new-role-label"
                        className="form-input"
                        type="text"
                        placeholder="Ej. Supervisor de obra"
                        value={newRoleLabel}
                        onChange={(e) => setNewRoleLabel(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn-primary" disabled={creatingRole || !newRoleKey.trim()}>
                      {creatingRole ? 'Creando...' : 'Crear rol'}
                    </button>
                  </div>
                </form>

                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '0.5rem' }}>Editar o eliminar roles</h2>
                <p className="shell-text">
                  Cambia el nombre mostrado o elimina un rol. No se puede eliminar un rol si hay usuarios asignados.
                </p>
                {loadingRoleLabels ? (
                  <p className="shell-text-muted">Cargando roles...</p>
                ) : (
                  <div className="roles-admin-list">
                    {roleLabels.map((r) => (
                      <div key={r.role} className="roles-admin-item">
                        <label>{r.role}</label>
                        <input
                          type="text"
                          value={editingRoleLabel[r.role] ?? r.label}
                          onChange={(e) => setEditingRoleLabel((prev) => ({ ...prev, [r.role]: e.target.value }))}
                        />
                        <button
                          type="button"
                          disabled={savingRoleLabel === r.role}
                          onClick={() => saveRoleLabel(r.role)}
                        >
                          {savingRoleLabel === r.role ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button
                          type="button"
                          className="danger"
                          style={{ marginLeft: '0.25rem' }}
                          disabled={deletingRole === r.role}
                          onClick={() => deleteRole(r.role)}
                          aria-label={`Eliminar rol ${r.role}`}
                        >
                          <IconTrash /> Eliminar
                        </button>
                      </div>
                    ))}
                    {roleLabels.length === 0 && (
                      <p className="shell-text-muted">No hay roles. Crea uno arriba.</p>
                    )}
                  </div>
                )}
                <h2 className="shell-title" style={{ fontSize: '1.1rem', marginTop: '1.5rem' }}>Permisos de menú por rol</h2>
                <p className="shell-text">
                  Marca las opciones de menú que cada rol puede ver.
                </p>
                {loadingPermissions ? (
                  <p className="shell-text-muted">Cargando permisos...</p>
                ) : (
                  <div className="perms-table-wrap">
                    <table className="perms-table" cellPadding={0} cellSpacing={0}>
                      <thead>
                        <tr>
                          <th className="perms-th perms-th-role">Rol</th>
                          {permissionMenuKeys.map((key) => (
                            <th key={key} className="perms-th">{MENU_LABELS[key as keyof typeof MENU_LABELS] ?? key}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rolePermissions.map((row) => {
                          const role = row.role;
                          const menuKeys = row.menuKeys ?? [];
                          return (
                            <tr key={role}>
                              <td className="perms-td perms-td-role">
                                {row.label ?? role}
                                {savingRole === role && <span className="perms-saving"> Guardando...</span>}
                              </td>
                              {permissionMenuKeys.map((menuKey) => (
                                <td key={menuKey} className="perms-td perms-td-check">
                                  <label className="perms-check-label">
                                    <input
                                      type="checkbox"
                                      checked={menuKeys.includes(menuKey)}
                                      disabled={savingRole === role}
                                      onChange={(e) => handlePermissionToggle(role, menuKey, e.target.checked)}
                                    />
                                    <span className="perms-check-box" />
                                  </label>
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {usersSubSection !== 'administrar' && (userMessage || userError) && (
              <>
                {userMessage && <p className="feedback feedback-success">{userMessage}</p>}
                {userError && <p className="feedback feedback-error">{userError}</p>}
              </>
            )}
          </section>
        )}

        {isInformeSection && (
          <div className="obra-selector-bar">
            <label htmlFor="informe-obra-select" className="obra-selector-label">
              Obra
            </label>
            {loadingObrasForInforme ? (
              <span className="shell-text-muted">Cargando obras...</span>
            ) : (
              <select
                id="informe-obra-select"
                className="obra-selector-select"
                value={selectedObraId}
                onChange={(e) => setSelectedObraId(e.target.value)}
              >
                <option value="">Seleccione la obra</option>
                {obrasForInforme.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} – {o.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {activeSection === 'datos' && (
          <section className="shell-card">
            <h1 className="shell-title">Informe diario - Datos generales</h1>
            <p className="shell-text">
              Complete los datos del reporte. La obra se toma del selector superior.
            </p>
            {informeMessage && <p className="feedback feedback-success">{informeMessage}</p>}
            {informeError && <p className="feedback feedback-error">{informeError}</p>}
            <form className="auth-form informe-datos-form" onSubmit={submitDatosGenerales}>
              <div className="form-row-2">
                <div className="informe-field">
                  <label className="informe-label" htmlFor="informe-no">INFORME NO. *</label>
                  <div className="informe-input-wrap">
                    <input
                      id="informe-no"
                      className="form-input"
                      type="text"
                      placeholder="Ej: IDO-2026-001"
                      required
                      readOnly
                      aria-readonly="true"
                      value={datosGeneralesForm.informeNo}
                      onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, informeNo: e.target.value }))}
                    />
                    <span className="informe-input-icon" aria-hidden><IconMic /></span>
                  </div>
                </div>
                <div className="informe-field">
                  <label className="informe-label" htmlFor="fecha-reporte">FECHA DE REPORTE *</label>
                  <div className="informe-input-wrap">
                    <input
                      id="fecha-reporte"
                      className="form-input"
                      type="date"
                      required
                      value={datosGeneralesForm.fechaReporte}
                      onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, fechaReporte: e.target.value }))}
                    />
                    <span className="informe-input-icon" aria-hidden><IconCalendar /></span>
                  </div>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label" htmlFor="centro-trabajo">CENTRO DE TRABAJO *</label>
                <div className="informe-input-wrap">
                  <input
                    id="centro-trabajo"
                    className="form-input"
                    type="text"
                    required
                    readOnly
                    aria-readonly="true"
                    value={datosGeneralesForm.centroTrabajo}
                    onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, centroTrabajo: e.target.value }))}
                  />
                  <span className="informe-input-icon" aria-hidden><IconMic /></span>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label" htmlFor="frente-obra">FRENTE DE OBRA *</label>
                <div className="informe-input-wrap">
                  <input
                    id="frente-obra"
                    className="form-input"
                    type="text"
                    placeholder="Ubicación específica"
                    required
                    value={datosGeneralesForm.frenteObra}
                    onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, frenteObra: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="informe-icon-button"
                    aria-label="Dictar frente de obra"
                    onClick={() => startVoiceCapture('frenteObra')}
                  >
                    <IconMic />
                  </button>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label" htmlFor="contratista">CONTRATISTA *</label>
                <div className="informe-input-wrap">
                  <select
                    id="contratista"
                    className="form-input"
                    required
                    value={datosGeneralesForm.contratista}
                    onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, contratista: e.target.value }))}
                  >
                    <option value="">Seleccione...</option>
                    {contratistasOptions.map((o) => (
                      <option key={o.id} value={o.nombre}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label" htmlFor="encargado">ENCARGADO DE REPORTE *</label>
                <div className="informe-input-wrap">
                  <select
                    id="encargado"
                    className="form-input"
                    required
                    value={datosGeneralesForm.encargadoReporte}
                    onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, encargadoReporte: e.target.value }))}
                  >
                    <option value="">Seleccione...</option>
                    {encargadosOptions.map((o) => (
                      <option key={o.id} value={o.nombre}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label" htmlFor="cargo">CARGO *</label>
                <div className="informe-input-wrap">
                  <select
                    id="cargo"
                    className="form-input"
                    required
                    value={datosGeneralesForm.cargo}
                    onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, cargo: e.target.value }))}
                  >
                    <option value="">Seleccione...</option>
                    {cargosOptions.map((o) => (
                      <option key={o.id} value={o.nombre}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row-2">
                <div className="informe-field">
                  <label className="informe-label" htmlFor="hora-entrada">HORA DE ENTRADA *</label>
                  <div className="informe-input-wrap">
                    <input
                      id="hora-entrada"
                      className="form-input"
                      type="time"
                      required
                      value={datosGeneralesForm.horaEntrada}
                      onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, horaEntrada: e.target.value }))}
                    />
                    <span className="informe-input-icon" aria-hidden><IconClock /></span>
                  </div>
                </div>
                <div className="informe-field">
                  <label className="informe-label" htmlFor="hora-salida">HORA DE SALIDA *</label>
                  <div className="informe-input-wrap">
                    <input
                      id="hora-salida"
                      className="form-input"
                      type="time"
                      required
                      value={datosGeneralesForm.horaSalida}
                      onChange={(e) => setDatosGeneralesForm((f) => ({ ...f, horaSalida: e.target.value }))}
                    />
                    <span className="informe-input-icon" aria-hidden><IconClock /></span>
                  </div>
                </div>
              </div>
              <div className="informe-field">
                <label className="informe-label">HORAS TOTALES DE OPERACIÓN</label>
                <div className="informe-input-readonly">{horasTotalesDisplay}</div>
              </div>
              <button
                type="submit"
                className="btn-primary"
                disabled={
                  savingInforme ||
                  !selectedObraId ||
                  !datosGeneralesForm.informeNo ||
                  !datosGeneralesForm.centroTrabajo ||
                  !datosGeneralesForm.fechaReporte ||
                  !datosGeneralesForm.contratista ||
                  !datosGeneralesForm.encargadoReporte ||
                  !datosGeneralesForm.cargo ||
                  !datosGeneralesForm.frenteObra
                }
              >
                {savingInforme ? 'Guardando...' : 'Guardar informe'}
              </button>
            </form>
          </section>
        )}

        {activeSection === 'jornada' && (
          <section className="shell-card">
            <h1 className="shell-title">Jornada y condiciones</h1>
            <p className="shell-text">
              Registro diario por obra y fecha. Si ya existe, se actualiza (upsert).
            </p>
            {jornadaMessage && <p className="feedback feedback-success">{jornadaMessage}</p>}
            {jornadaError && <p className="feedback feedback-error">{jornadaError}</p>}

            <form className="auth-form" onSubmit={submitJornada}>
              <div className="section-divider">
                <h2 className="section-title">Suspensión de actividades</h2>
              </div>
              <div className="form-field">
                <label className="informe-label">¿HUBO SUSPENSIÓN? *</label>
                <div className="toggle-group">
                  <button
                    type="button"
                    className={`toggle-button ${!jornadaForm.huboSuspension ? 'toggle-active' : ''}`}
                    onClick={() => setJornadaForm((p) => ({ ...p, huboSuspension: false }))}
                  >
                    NO
                  </button>
                  <button
                    type="button"
                    className={`toggle-button ${jornadaForm.huboSuspension ? 'toggle-active' : ''}`}
                    onClick={() => setJornadaForm((p) => ({ ...p, huboSuspension: true }))}
                  >
                    SÍ
                  </button>
                </div>
              </div>

              {jornadaForm.huboSuspension && (
                <>
                  <div className="informe-field">
                    <label className="informe-label" htmlFor="motivo-suspension">MOTIVO DE SUSPENSIÓN *</label>
                    <div className="informe-input-wrap">
                      <textarea
                        id="motivo-suspension"
                        className="form-input textarea-input"
                        rows={3}
                        placeholder="Describa el motivo de la suspensión"
                        required
                        value={jornadaForm.motivoSuspension}
                        onChange={(e) => setJornadaForm((p) => ({ ...p, motivoSuspension: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="informe-icon-button textarea-mic"
                        aria-label="Dictar motivo de suspensión"
                        onClick={() => startVoiceCapture('motivoSuspension')}
                      >
                        <IconMic />
                      </button>
                    </div>
                  </div>
                  <div className="form-row-2">
                    <div className="informe-field">
                      <label className="informe-label" htmlFor="hora-suspension">HORA DE SUSPENSIÓN *</label>
                      <div className="informe-input-wrap">
                        <input
                          id="hora-suspension"
                          className="form-input"
                          type="time"
                          required
                          value={jornadaForm.horaSuspension}
                          onChange={(e) => setJornadaForm((p) => ({ ...p, horaSuspension: e.target.value }))}
                        />
                        <span className="informe-input-icon" aria-hidden><IconClock /></span>
                      </div>
                    </div>
                    <div className="informe-field">
                      <label className="informe-label" htmlFor="hora-reinicio">HORA DE REINICIO *</label>
                      <div className="informe-input-wrap">
                        <input
                          id="hora-reinicio"
                          className="form-input"
                          type="time"
                          required
                          value={jornadaForm.horaReinicio}
                          onChange={(e) => setJornadaForm((p) => ({ ...p, horaReinicio: e.target.value }))}
                        />
                        <span className="informe-input-icon" aria-hidden><IconClock /></span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="section-divider">
                <h2 className="section-title">Información meteorológica</h2>
              </div>
              <div className="form-row-2">
                <div className="informe-field">
                  <label className="informe-label" htmlFor="tipo-clima">TIPO DE CLIMA *</label>
                  <select
                    id="tipo-clima"
                    className="form-input"
                    required
                    value={jornadaForm.tipoClima}
                    onChange={(e) => setJornadaForm((p) => ({ ...p, tipoClima: e.target.value }))}
                  >
                    <option value="">Seleccione...</option>
                    <option value="SOLEADO">Soleado</option>
                    <option value="NUBLADO">Nublado</option>
                    <option value="LLUVIA">Lluvia</option>
                    <option value="TORMENTA">Tormenta</option>
                    <option value="VIENTO">Viento</option>
                  </select>
                </div>
                <div className="informe-field">
                  <label className="informe-label" htmlFor="horas-clima">HORAS CON ESA CONDICIÓN *</label>
                  <input
                    id="horas-clima"
                    className="form-input"
                    type="number"
                    min={0}
                    step={0.5}
                    required
                    value={jornadaForm.horasClima}
                    onChange={(e) =>
                      setJornadaForm((p) => ({ ...p, horasClima: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={
                  savingJornada ||
                  !selectedObraId ||
                  !jornadaForm.tipoClima ||
                  (jornadaForm.huboSuspension &&
                    (!jornadaForm.motivoSuspension ||
                      !jornadaForm.horaSuspension ||
                      !jornadaForm.horaReinicio))
                }
              >
                {savingJornada ? 'Guardando...' : 'Guardar jornada y condiciones'}
              </button>
            </form>
          </section>
        )}

        {activeSection === 'personal' && (
          <section className="shell-card shell-card-wide">
            <div className="personal-header">
              <div>
                <h1 className="shell-title">Personal en obra</h1>
                <p className="shell-text">Registro diario por obra y fecha (upsert).</p>
              </div>
              <button type="button" className="btn-add-personal" onClick={addPersonalRow}>
                + Agregar personal
              </button>
            </div>

            {personalMessage && <p className="feedback feedback-success">{personalMessage}</p>}
            {personalError && <p className="feedback feedback-error">{personalError}</p>}

            {loadingPersonal ? (
              <p className="shell-text-muted">Cargando personal...</p>
            ) : (
              <div className="users-table-wrap personal-table-wrap">
                <table className="users-table personal-table">
                  <thead>
                    <tr>
                      <th>Nombre y apellidos</th>
                      <th>Cargo</th>
                      <th>Subcontratista</th>
                      <th>Hora entrada</th>
                      <th>Hora salida</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {personalRows.map((r, idx) => (
                      <tr key={r.id ?? idx}>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Nombre completo"
                            value={r.nombre}
                            onChange={(e) => updatePersonalRow(idx, { nombre: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Cargo"
                            value={r.cargo}
                            onChange={(e) => updatePersonalRow(idx, { cargo: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Subcontratista"
                            value={r.subcontratista}
                            onChange={(e) => updatePersonalRow(idx, { subcontratista: e.target.value })}
                          />
                        </td>
                        <td>
                          <div className="personal-time-wrap">
                            <input
                              className="personal-input"
                              type="time"
                              value={r.horaEntrada}
                              onChange={(e) => updatePersonalRow(idx, { horaEntrada: e.target.value })}
                            />
                            <span className="personal-time-icon" aria-hidden>
                              <IconClock />
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="personal-time-wrap">
                            <input
                              className="personal-input"
                              type="time"
                              value={r.horaSalida}
                              onChange={(e) => updatePersonalRow(idx, { horaSalida: e.target.value })}
                            />
                            <span className="personal-time-icon" aria-hidden>
                              <IconClock />
                            </span>
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-delete-personal"
                            aria-label="Eliminar fila"
                            onClick={() => removePersonalRow(idx)}
                          >
                            <IconTrash />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {personalRows.length === 0 && (
                  <p className="shell-text-muted" style={{ padding: '1rem' }}>
                    No hay personal registrado. Usa “Agregar personal”.
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              disabled={savingPersonal || !selectedObraId}
              onClick={savePersonal}
            >
              {savingPersonal ? 'Guardando...' : 'Guardar personal'}
            </button>
          </section>
        )}

        {activeSection === 'equipos' && (
          <section className="shell-card shell-card-wide">
            <h1 className="shell-title">Equipos y materiales</h1>
            <div className="users-tabs">
              <button
                type="button"
                className={`users-tab ${equiposTab === 'maquinaria' ? 'users-tab-active' : ''}`}
                onClick={() => setEquiposTab('maquinaria')}
              >
                Maquinaria / Equipos
              </button>
              <button
                type="button"
                className={`users-tab ${equiposTab === 'ingreso' ? 'users-tab-active' : ''}`}
                onClick={() => setEquiposTab('ingreso')}
              >
                Ingreso de material
              </button>
              <button
                type="button"
                className={`users-tab ${equiposTab === 'entregado' ? 'users-tab-active' : ''}`}
                onClick={() => setEquiposTab('entregado')}
              >
                Material entregado
              </button>
            </div>

            {equiposMessage && <p className="feedback feedback-success">{equiposMessage}</p>}
            {equiposError && <p className="feedback feedback-error">{equiposError}</p>}

            {equiposTab === 'maquinaria' && (
              <>
                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">
                      Registre equipos por obra y fecha. Incluye <strong>hora de ingreso</strong> y{' '}
                      <strong>hora de salida</strong>.
                    </p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addEquipoRow}>
                    + Agregar equipo
                  </button>
                </div>

                {loadingEquipos ? (
                  <p className="shell-text-muted">Cargando equipos...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table equipos-table">
                      <thead>
                        <tr>
                          <th>Descripción</th>
                          <th>Placa / Ref</th>
                          <th>Propio/Alquilado</th>
                          <th>Estado</th>
                          <th>Hora ingreso</th>
                          <th>Hora salida</th>
                          <th>Horas trabajadas</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {equiposRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Descripción"
                                value={r.descripcion}
                                onChange={(e) => updateEquipoRow(idx, { descripcion: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Placa"
                                value={r.placaRef}
                                onChange={(e) => updateEquipoRow(idx, { placaRef: e.target.value })}
                              />
                            </td>
                            <td>
                              <select
                                className="personal-input"
                                value={r.propiedad}
                                onChange={(e) => updateEquipoRow(idx, { propiedad: e.target.value })}
                              >
                                <option value="">Seleccione...</option>
                                <option value="PROPIO">Propio</option>
                                <option value="ALQUILADO">Alquilado</option>
                              </select>
                            </td>
                            <td>
                              <select
                                className="personal-input"
                                value={r.estado}
                                onChange={(e) => updateEquipoRow(idx, { estado: e.target.value })}
                              >
                                <option value="">Seleccione...</option>
                                <option value="OPERATIVO">Operativo</option>
                                <option value="EN_MANTENIMIENTO">En mantenimiento</option>
                                <option value="FUERA_DE_SERVICIO">Fuera de servicio</option>
                              </select>
                            </td>
                            <td>
                              <div className="personal-time-wrap">
                                <input
                                  className="personal-input"
                                  type="time"
                                  value={r.horaIngreso}
                                  onChange={(e) => updateEquipoRow(idx, { horaIngreso: e.target.value })}
                                />
                                <span className="personal-time-icon" aria-hidden>
                                  <IconClock />
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="personal-time-wrap">
                                <input
                                  className="personal-input"
                                  type="time"
                                  value={r.horaSalida}
                                  onChange={(e) => updateEquipoRow(idx, { horaSalida: e.target.value })}
                                />
                                <span className="personal-time-icon" aria-hidden>
                                  <IconClock />
                                </span>
                              </div>
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="number"
                                min={0}
                                step={0.5}
                                value={r.horasTrabajadas}
                                onChange={(e) => updateEquipoRow(idx, { horasTrabajadas: Number(e.target.value) })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeEquipoRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {equiposRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay equipos registrados. Usa “Agregar equipo”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingEquipos || !selectedObraId}
                  onClick={saveEquipos}
                >
                  {savingEquipos ? 'Guardando...' : 'Guardar equipos'}
                </button>
              </>
            )}

            {equiposTab === 'ingreso' && (
              <>
                {ingresoMessage && <p className="feedback feedback-success">{ingresoMessage}</p>}
                {ingresoError && <p className="feedback feedback-error">{ingresoError}</p>}

                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">
                      Registre ingresos de material por obra y fecha.
                    </p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addIngresoRow}>
                    + Agregar ingreso
                  </button>
                </div>

                {loadingIngreso ? (
                  <p className="shell-text-muted">Cargando ingresos...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table equipos-table">
                      <thead>
                        <tr>
                          <th>Proveedor</th>
                          <th>Tipo de material</th>
                          <th>No. remisión</th>
                          <th>Unidad</th>
                          <th>Cantidad</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ingresoRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Proveedor"
                                value={r.proveedor}
                                onChange={(e) => updateIngresoRow(idx, { proveedor: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Material"
                                value={r.tipoMaterial}
                                onChange={(e) => updateIngresoRow(idx, { tipoMaterial: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Remisión"
                                value={r.noRemision}
                                onChange={(e) => updateIngresoRow(idx, { noRemision: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Unidad"
                                value={r.unidad}
                                onChange={(e) => updateIngresoRow(idx, { unidad: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="number"
                                min={0}
                                step={0.5}
                                value={r.cantidad}
                                onChange={(e) => updateIngresoRow(idx, { cantidad: Number(e.target.value) })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeIngresoRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {ingresoRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay ingresos registrados. Usa “Agregar ingreso”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingIngreso || !selectedObraId}
                  onClick={saveIngresos}
                >
                  {savingIngreso ? 'Guardando...' : 'Guardar ingreso'}
                </button>
              </>
            )}

            {equiposTab === 'entregado' && (
              <>
                {entregaMessage && <p className="feedback feedback-success">{entregaMessage}</p>}
                {entregaError && <p className="feedback feedback-error">{entregaError}</p>}

                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">
                      Registre materiales entregados por obra y fecha.
                    </p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addEntregaRow}>
                    + Agregar entrega
                  </button>
                </div>

                {loadingEntrega ? (
                  <p className="shell-text-muted">Cargando entregas...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table equipos-table">
                      <thead>
                        <tr>
                          <th>Tipo de material</th>
                          <th>Unidad</th>
                          <th>Cantidad</th>
                          <th>Contratista</th>
                          <th>Firma recibido</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entregaRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Material"
                                value={r.tipoMaterial}
                                onChange={(e) => updateEntregaRow(idx, { tipoMaterial: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Unidad"
                                value={r.unidad}
                                onChange={(e) => updateEntregaRow(idx, { unidad: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="number"
                                min={0}
                                step={0.5}
                                value={r.cantidad}
                                onChange={(e) => updateEntregaRow(idx, { cantidad: Number(e.target.value) })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Contratista"
                                value={r.contratista}
                                onChange={(e) => updateEntregaRow(idx, { contratista: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                checked={r.firmaRecibido}
                                onChange={(e) => updateEntregaRow(idx, { firmaRecibido: e.target.checked })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeEntregaRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {entregaRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay entregas registradas. Usa “Agregar entrega”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingEntrega || !selectedObraId}
                  onClick={saveEntregas}
                >
                  {savingEntrega ? 'Guardando...' : 'Guardar entregas'}
                </button>
              </>
            )}
          </section>
        )}

        {activeSection === 'actividades' && (
          <section className="shell-card shell-card-wide">
            <div className="personal-header">
              <div>
                <h1 className="shell-title">Actividades desarrolladas</h1>
                <p className="shell-text">Registro diario por obra y fecha (upsert).</p>
              </div>
              <button type="button" className="btn-add-personal" onClick={addActividadRow}>
                + Agregar actividad
              </button>
            </div>

            {actividadMessage && <p className="feedback feedback-success">{actividadMessage}</p>}
            {actividadError && <p className="feedback feedback-error">{actividadError}</p>}

            {loadingActividad ? (
              <p className="shell-text-muted">Cargando actividades...</p>
            ) : (
              <div className="users-table-wrap">
                <table className="users-table actividades-table">
                  <thead>
                    <tr>
                      <th>PK</th>
                      <th>Abscisado</th>
                      <th>Ítem contractual</th>
                      <th>Descripción</th>
                      <th>Unidad de medida</th>
                      <th>Observación</th>
                      <th>Largo (m)</th>
                      <th>Ancho (m)</th>
                      <th>Altura (m)</th>
                      <th>Cantidad total</th>
                      <th>Imágenes</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actividadRows.map((r, idx) => (
                      <tr key={r.id ?? idx}>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Ej. K0"
                            value={r.pk}
                            onChange={(e) => updateActividadRow(idx, { pk: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Ej. +000"
                            value={r.abscisado}
                            onChange={(e) => updateActividadRow(idx, { abscisado: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Item"
                            value={r.itemContractual}
                            onChange={(e) => updateActividadRow(idx, { itemContractual: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Descripción"
                            value={r.descripcion}
                            onChange={(e) => updateActividadRow(idx, { descripcion: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="text"
                            placeholder="Ej. m3"
                            value={r.unidadMedida}
                            onChange={(e) => updateActividadRow(idx, { unidadMedida: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label="Marcar con observación"
                            checked={Boolean(r.observacion)}
                            onChange={(e) => updateActividadRow(idx, { observacion: e.target.checked })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="number"
                            min={0}
                            step={0.01}
                            value={r.largo}
                            onChange={(e) => updateActividadRow(idx, { largo: Number(e.target.value) })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="number"
                            min={0}
                            step={0.01}
                            value={r.ancho}
                            onChange={(e) => updateActividadRow(idx, { ancho: Number(e.target.value) })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="number"
                            min={0}
                            step={0.01}
                            value={r.altura}
                            onChange={(e) => updateActividadRow(idx, { altura: Number(e.target.value) })}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input personal-input-readonly"
                            type="text"
                            readOnly
                            value={`${Number(r.cantidadTotal ?? 0).toFixed(2)} ${r.unidadMedida || 'm3'}`}
                          />
                        </td>
                        <td>
                          <input
                            className="personal-input"
                            type="file"
                            accept="image/*"
                            aria-label="Subir imagen"
                            disabled={uploadingActividadImage}
                            onChange={(e) =>
                              uploadActividadImagen(idx, e.target.files && e.target.files[0] ? e.target.files[0] : null)
                            }
                          />
                          {r.imagenUrl ? (
                            <div style={{ marginTop: '0.25rem' }}>
                              <img
                                src={r.imagenUrl}
                                alt="Imagen actividad"
                                style={{ maxWidth: 52, maxHeight: 52, objectFit: 'cover' }}
                              />
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-delete-personal"
                            aria-label="Eliminar fila"
                            onClick={() => removeActividadRow(idx)}
                          >
                            <IconTrash />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {actividadRows.length === 0 && (
                  <p className="shell-text-muted" style={{ padding: '1rem' }}>
                    No hay actividades. Usa “Agregar actividad”.
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              disabled={savingActividad || !selectedObraId}
              onClick={saveActividades}
            >
              {savingActividad ? 'Guardando...' : 'Guardar actividades'}
            </button>
          </section>
        )}

        {activeSection === 'calidad' && (
          <section className="shell-card shell-card-wide">
            <h1 className="shell-title">Informe diario - Calidad e incidentes</h1>
            <p className="shell-text">Registro diario por obra y fecha. Usa pestañas para ensayos y daños.</p>

            <div className="users-tabs">
              <button
                type="button"
                className={`users-tab ${calidadTab === 'ensayos' ? 'users-tab-active' : ''}`}
                onClick={() => setCalidadTab('ensayos')}
              >
                Ensayos realizados
              </button>
              <button
                type="button"
                className={`users-tab ${calidadTab === 'danos' ? 'users-tab-active' : ''}`}
                onClick={() => setCalidadTab('danos')}
              >
                Daños a redes de servicios públicos
              </button>
              <button
                type="button"
                className={`users-tab ${calidadTab === 'noConformidades' ? 'users-tab-active' : ''}`}
                onClick={() => setCalidadTab('noConformidades')}
              >
                No conformidades / reprocesos
              </button>
            </div>

            {calidadTab === 'ensayos' && (
              <>
                {ensayosMessage && <p className="feedback feedback-success">{ensayosMessage}</p>}
                {ensayosError && <p className="feedback feedback-error">{ensayosError}</p>}

                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">
                      Registre ensayos por obra y fecha (upsert). Incluye laboratorio, localización, resultado y observación.
                    </p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addEnsayoRow}>
                    + AGREGAR ENSAYO
                  </button>
                </div>

                {loadingEnsayos ? (
                  <p className="shell-text-muted">Cargando ensayos...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>MATERIAL / ACTIVIDAD</th>
                          <th>TIPO DE ENSAYO</th>
                          <th>ID MUESTRA</th>
                          <th>LABORATORIO</th>
                          <th>LOCALIZACIÓN</th>
                          <th>RESULTADO</th>
                          <th>OBSERVACIÓN</th>
                          <th>ACCIÓN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ensayosRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Material"
                                value={r.materialActividad}
                                onChange={(e) => updateEnsayoRow(idx, { materialActividad: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Ensayo"
                                value={r.tipoEnsayo}
                                onChange={(e) => updateEnsayoRow(idx, { tipoEnsayo: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="ID"
                                value={r.idMuestra}
                                onChange={(e) => updateEnsayoRow(idx, { idMuestra: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Laboratorio"
                                value={r.laboratorio}
                                onChange={(e) => updateEnsayoRow(idx, { laboratorio: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Localización"
                                value={r.localizacion}
                                onChange={(e) => updateEnsayoRow(idx, { localizacion: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Resultado"
                                value={r.resultado}
                                onChange={(e) => updateEnsayoRow(idx, { resultado: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Observación"
                                value={r.observacion}
                                onChange={(e) => updateEnsayoRow(idx, { observacion: e.target.value })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeEnsayoRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {ensayosRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay ensayos registrados. Usa “Agregar ensayo”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingEnsayos || !selectedObraId}
                  onClick={saveEnsayos}
                  style={{ marginTop: '0.9rem' }}
                >
                  {savingEnsayos ? 'Guardando...' : 'Guardar ensayos'}
                </button>
              </>
            )}

            {calidadTab === 'danos' && (
              <>
                {danosMessage && <p className="feedback feedback-success">{danosMessage}</p>}
                {danosError && <p className="feedback feedback-error">{danosError}</p>}

                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">Registre daños por obra y fecha. Agrega observación cuando aplique.</p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addDanoRow}>
                    + REGISTRAR DAÑO
                  </button>
                </div>

                {loadingDanos ? (
                  <p className="shell-text-muted">Cargando daños...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>HORA REPORTE</th>
                          <th>DIRECCIÓN</th>
                          <th>TIPO DAÑO</th>
                          <th>ENTIDAD</th>
                          <th>NO. REPORTE</th>
                          <th>OBSERVACIÓN</th>
                          <th>ACCIÓN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {danosRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="time"
                                value={r.horaReporte}
                                onChange={(e) => updateDanoRow(idx, { horaReporte: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Dirección"
                                value={r.direccion}
                                onChange={(e) => updateDanoRow(idx, { direccion: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Tipo"
                                value={r.tipoDano}
                                onChange={(e) => updateDanoRow(idx, { tipoDano: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Entidad"
                                value={r.entidad}
                                onChange={(e) => updateDanoRow(idx, { entidad: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="No. reporte"
                                value={r.noReporte}
                                onChange={(e) => updateDanoRow(idx, { noReporte: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Observación"
                                value={r.observacion}
                                onChange={(e) => updateDanoRow(idx, { observacion: e.target.value })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeDanoRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {danosRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay daños registrados. Usa “Registrar daño”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingDanos || !selectedObraId}
                  onClick={saveDanos}
                  style={{ marginTop: '0.9rem' }}
                >
                  {savingDanos ? 'Guardando...' : 'Guardar daños'}
                </button>
              </>
            )}

            {calidadTab === 'noConformidades' && (
              <>
                {noConformidadesMessage && (
                  <p className="feedback feedback-success">{noConformidadesMessage}</p>
                )}
                {noConformidadesError && (
                  <p className="feedback feedback-error">{noConformidadesError}</p>
                )}

                <div className="personal-header" style={{ marginBottom: '0.75rem' }}>
                  <div>
                    <p className="shell-text">Registre no conformidades por obra y fecha (upsert).</p>
                  </div>
                  <button type="button" className="btn-add-personal" onClick={addNoConformidadRow}>
                    + AGREGAR NO CONFORMIDAD
                  </button>
                </div>

                {loadingNoConformidades ? (
                  <p className="shell-text-muted">Cargando no conformidades...</p>
                ) : (
                  <div className="users-table-wrap">
                    <table className="users-table">
                      <thead>
                        <tr>
                          <th>NO. DE NO CONFORMIDAD</th>
                          <th>DETALLE</th>
                          <th>ESTADO</th>
                          <th>ACCIÓN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {noConformidadesRows.map((r, idx) => (
                          <tr key={r.id ?? idx}>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="NC-001"
                                value={r.noConformidad}
                                onChange={(e) => updateNoConformidadRow(idx, { noConformidad: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="personal-input"
                                type="text"
                                placeholder="Detalle"
                                value={r.detalle}
                                onChange={(e) => updateNoConformidadRow(idx, { detalle: e.target.value })}
                              />
                            </td>
                            <td>
                              <select
                                className="personal-input"
                                value={r.estado}
                                onChange={(e) => updateNoConformidadRow(idx, { estado: e.target.value })}
                              >
                                <option value="">Seleccione...</option>
                                <option value="PENDIENTE">Pendiente</option>
                                <option value="EN_PROCESO">En proceso</option>
                                <option value="CERRADA">Cerrada</option>
                              </select>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-delete-personal"
                                aria-label="Eliminar fila"
                                onClick={() => removeNoConformidadRow(idx)}
                              >
                                <IconTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {noConformidadesRows.length === 0 && (
                      <p className="shell-text-muted" style={{ padding: '1rem' }}>
                        No hay no conformidades. Usa “Agregar no conformidad”.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingNoConformidades || !selectedObraId}
                  onClick={saveNoConformidades}
                  style={{ marginTop: '0.9rem' }}
                >
                  {savingNoConformidades ? 'Guardando...' : 'Guardar no conformidades'}
                </button>
              </>
            )}
          </section>
        )}

        {activeSection === 'evidencias' && (
          <section className="shell-card shell-card-wide">
            <h1 className="shell-title">Informe diario - Evidencias y cierre</h1>
            <p className="shell-text">Adjunta evidencias fotográficas y completa observaciones y firmas.</p>

            {evidenciasMessage && <p className="feedback feedback-success">{evidenciasMessage}</p>}
            {evidenciasError && <p className="feedback feedback-error">{evidenciasError}</p>}

            {loadingEvidencias ? (
              <p className="shell-text-muted">Cargando evidencias...</p>
            ) : (
              <>
                <div style={{ marginTop: '0.75rem' }}>
                  <div className="section-title" style={{ marginTop: 0 }}>
                    ¿SE CARGÓ REGISTRO FOTOGRÁFICO?
                  </div>
                  <div className="toggle-group" aria-label="Registro fotográfico">
                    <button
                      type="button"
                      className={`toggle-button ${!registroFotografico ? 'toggle-active' : ''}`}
                      onClick={() => setRegistroFotografico(false)}
                    >
                      NO
                    </button>
                    <button
                      type="button"
                      className={`toggle-button ${registroFotografico ? 'toggle-active' : ''}`}
                      onClick={() => setRegistroFotografico(true)}
                    >
                      SÍ
                    </button>
                  </div>
                </div>

                <div className="section-divider" />

                <div style={{ marginTop: '0.75rem' }}>
                  <div className="section-title" style={{ marginTop: 0 }}>CARGA DE FOTOGRAFÍAS</div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      uploadEvidenciasFotos(e.dataTransfer.files);
                    }}
                    onClick={() => evidenciaFileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') evidenciaFileInputRef.current?.click();
                    }}
                    style={{
                      border: '2px dashed rgba(209, 213, 219, 0.9)',
                      borderRadius: 12,
                      padding: '1rem',
                      background: '#f9fafb',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#111827' }}>
                      Arrastra archivos aquí o haz clic para seleccionar
                    </div>
                    <div style={{ marginTop: '0.5rem', color: '#6b7280', fontSize: '0.9rem' }}>
                      Formatos: JPG, PNG. Máx 5MB por archivo.
                    </div>
                    <input
                      ref={evidenciaFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => uploadEvidenciasFotos(e.target.files)}
                    />
                  </div>

                  {uploadingEvidencia && <p className="shell-text-muted" style={{ marginTop: '0.5rem' }}>Subiendo...</p>}

                  {evidenciaUrls.length > 0 && (
                    <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: '0.5rem' }}>
                      {evidenciaUrls.map((url, idx) => (
                        <div key={`${url}-${idx}`} style={{ position: 'relative', borderRadius: 10, border: '1px solid rgba(209, 213, 219, 0.9)', overflow: 'hidden', background: '#fff' }}>
                          <img src={url} alt={`Evidencia ${idx + 1}`} style={{ width: '100%', height: 78, objectFit: 'cover', display: 'block' }} />
                          <button
                            type="button"
                            aria-label="Eliminar evidencia"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeEvidenciaUrl(idx);
                            }}
                            style={{
                              position: 'absolute',
                              top: 6,
                              right: 6,
                              width: 28,
                              height: 28,
                              borderRadius: 999,
                              border: '1px solid rgba(229, 231, 235, 0.9)',
                              background: 'rgba(255,255,255,0.95)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            <IconTrash />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="section-divider" />

                <div style={{ marginTop: '0.75rem' }}>
                  <div className="section-title" style={{ marginTop: 0 }}>OBSERVACIONES GENERALES</div>
                  <textarea
                    className="textarea-input personal-input"
                    placeholder="Escribe observaciones generales..."
                    value={observacionesGenerales}
                    onChange={(e) => setObservacionesGenerales(e.target.value)}
                    style={{ width: '100%', marginTop: '0.4rem', minHeight: 110 }}
                  />
                </div>

                <div style={{ marginTop: '0.75rem' }}>
                  <div className="section-title" style={{ marginTop: 0 }}>OBSERVACIONES</div>
                  <textarea
                    className="textarea-input personal-input"
                    placeholder="Describe cualquier observación relevante del día de trabajo..."
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    style={{ width: '100%', marginTop: '0.4rem', minHeight: 110 }}
                  />
                </div>

                <div className="section-divider" />

                <div style={{ marginTop: '0.75rem' }}>
                  <div className="section-title" style={{ marginTop: 0 }}>FIRMAS Y RESPONSABLES</div>

                  <div className="form-row-2" style={{ marginTop: '0.75rem' }}>
                    <div className="form-field">
                      <label className="form-label">Responsable de diligenciamiento</label>
                      <input
                        className="form-input"
                        type="text"
                        placeholder="Nombre completo"
                        value={responsableDiligenciamiento}
                        onChange={(e) => setResponsableDiligenciamiento(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Residente de obra</label>
                      <input
                        className="form-input"
                        type="text"
                        placeholder="Nombre completo"
                        value={residenteObra}
                        onChange={(e) => setResidenteObra(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div className="form-field">
                      <label className="form-label">Auxiliar de ingeniería</label>
                      <input
                        className="form-input"
                        type="text"
                        placeholder="Nombre completo"
                        value={auxiliarIngenieria}
                        onChange={(e) => setAuxiliarIngenieria(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Visto bueno director de obra</label>
                      <input
                        className="form-input"
                        type="text"
                        placeholder="Nombre completo"
                        value={vistoBuenoDirectorObra}
                        onChange={(e) => setVistoBuenoDirectorObra(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  disabled={savingEvidencias || !selectedObraId}
                  onClick={saveEvidencias}
                  style={{ marginTop: '1rem' }}
                >
                  {savingEvidencias ? 'Guardando...' : 'Guardar evidencias y cierre'}
                </button>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

