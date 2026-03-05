import React from 'react';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper } from '@mui/material';
import { useState, useEffect } from 'react';
import { TextField, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import CallIcon from '@mui/icons-material/Call';
import CallEndIcon from '@mui/icons-material/CallEnd';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import axios from 'axios';
import { useSelector } from "react-redux";
import {default as ModalJSX} from './Modal';
import {default as TablaRegistro} from './InformeTabla';
import Swal from 'sweetalert2';

const isElectron = () => {
    return window && window.process && window.process.type;
};

const Tabla = ({titulos, data, NombreTorre, NombreApto, setIdTorre, setNombreTorre, setNombreApto, setIdApto, IdDepa}) => {
    const userState = useSelector((store) => store.user);
    const [columns, setcolumns] = useState([]);
    const [Render, setRender] = useState(false);
    const [rows, setrows] = useState([]);
    const [PermisoRenderVacio, setPermisoRenderVacio] = useState(false);
    const [filtro, setFiltro] = useState('');
    const [datosFiltrados, setDatosFiltrados] = useState(rows);
    
    // Estados para el manejo de llamadas
    const [isCallActive, setIsCallActive] = useState(false);
    const [callDuration, setCallDuration] = useState(0);
    const [callDialogOpen, setCallDialogOpen] = useState(false);
    const [activePhoneNumber, setActivePhoneNumber] = useState('');
    const [callInterval, setCallInterval] = useState(null);
    const [autoCloseTimeout, setAutoCloseTimeout] = useState(null);
    const [ModalView, setModalView] = useState(false);
    const [DataTabla, setDataTabla] = useState([]);
    const [currentPort, setCurrentPort] = useState(null);

    // Formatea la duración de segundos a minutos:segundos
    const formatDuration = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    const obtenerFechaSQL = () => {
        const fecha = new Date();
        const año = fecha.getFullYear();
        const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
        const dia = fecha.getDate().toString().padStart(2, '0');
        return `${año}-${mes}-${dia}`;
    };

    const GuardarRegistroLlamada = (IdResidente) => {
        console.log('Registro de llamada guardado');
        axios.post('http://localhost:3000/Api/RegistroLLamada-create', {
            IdUser: userState.userName,
            IdDepa: NombreApto,
            IdResidente,
            Fecha: obtenerFechaSQL()
        })
        .then(function (response) {
            console.log(response.data);
        })
        .catch(function (error) {
            console.log(error);
        });
    };

    // Inicializa la conexión con el módem
    const initializeModem = async () => {
        try {
            console.log("Intentando inicializar módem...");
            
            if (currentPort && currentPort.readable && currentPort.writable) {
                console.log("Puerto ya inicializado, reutilizando");
                return currentPort;
            }
            
            const isElectronEnv = window && window.process && window.process.type;
            console.log("Entorno Electron:", isElectronEnv ? "Sí" : "No");
            
            let port;
            if (isElectronEnv) {
                console.log("Inicializando en entorno Electron");
                
                try {
                    if (window.electronAPI && window.electronAPI.getSerialPorts) {
                        console.log("Obteniendo lista de puertos disponibles...");
                        const availablePorts = await window.electronAPI.getSerialPorts();
                        console.log("Puertos disponibles:", availablePorts);
                        
                        if (availablePorts && availablePorts.length > 0) {
                            console.log("Conectando al primer puerto disponible:", availablePorts[0]);
                            
                            if (window.electronAPI.connectToSerialPort) {
                                port = await window.electronAPI.connectToSerialPort(availablePorts[0]);
                                console.log("Conexión exitosa al puerto", availablePorts[0]);
                            }
                        } else {
                            console.log("No se encontraron puertos disponibles");
                        }
                    } else if (window.electronAPI && window.electronAPI.requestSerialPort) {
                        console.log("Usando API de solicitud de puerto serial");
                        port = await window.electronAPI.requestSerialPort();
                    } else {
                        console.log("No se encontró API de puerto serial en Electron");
                        
                        // Crear un puerto simulado para desarrollo
                        console.log("Creando puerto simulado para desarrollo");
                        port = {
                            readable: true,
                            writable: {
                                getWriter: () => ({
                                    write: async () => true,
                                    releaseLock: () => {}
                                })
                            },
                            close: () => {}
                        };
                    }
                } catch (electronError) {
                    console.error("Error específico de Electron:", electronError);
                    
                    // Crear un puerto simulado como fallback
                    console.log("Creando puerto simulado como fallback después de error");
                    port = {
                        readable: true,
                        writable: {
                            getWriter: () => ({
                                write: async () => true,
                                releaseLock: () => {}
                            })
                        },
                        close: () => {}
                    };
                }
            } else {
                console.log("Inicializando en entorno navegador");
                try {
                    port = await navigator.serial.requestPort();
                    await port.open({ baudRate: 9600 });
                    console.log("Puerto serie abierto correctamente");
                } catch (browserError) {
                    console.error("Error al abrir puerto en navegador:", browserError);
                    throw browserError;
                }
            }
            
            if (port) {
                console.log("Puerto inicializado correctamente");
                setCurrentPort(port);
                return port;
            } else {
                console.error("No se pudo obtener un puerto válido");
                return null;
            }
        } catch (error) {
            console.error("Error completo al inicializar el módem:", error);
            if (error.name) console.error("Nombre del error:", error.name);
            if (error.message) console.error("Mensaje del error:", error.message);
            if (error.stack) console.error("Stack del error:", error.stack);
            
            return null;
        }
    };

    // Marca el número de teléfono
    const dialNumber = async (port, phoneNumber) => {
        try {
            console.log("Iniciando marcado de número:", phoneNumber);
            const isElectronEnv = window && window.process && window.process.type;
            
            if (isElectronEnv) {
                console.log("Marcando en entorno Electron");
                
                if (window.electronAPI && window.electronAPI.dialPhoneNumber) {
                    console.log("Usando API de Electron para marcar");
                    return await window.electronAPI.dialPhoneNumber(port, phoneNumber);
                } else {
                    console.log("Sin API de marcado en Electron, simulando llamada");
                    console.log(`Simulando llamada a ${phoneNumber} en Electron`);
                    return true;
                }
            } else {
                console.log("Marcando en entorno navegador");
                const encoder = new TextEncoder();
                
                if (!port.writable) {
                    console.error("Error: El puerto no tiene propiedad writable");
                    return false;
                }
                
                const writer = port.writable.getWriter();
                console.log("Writer obtenido, enviando comando reset");
                
                await writer.write(encoder.encode("ATZ\r\n"));
                console.log("Comando reset enviado, esperando 500ms");
                await new Promise(resolve => setTimeout(resolve, 500));
                
                console.log("Enviando comando para marcar:", `ATD${phoneNumber}`);
                await writer.write(encoder.encode(`ATD${phoneNumber}\r\n`));
                console.log("Comando para marcar enviado");
                
                writer.releaseLock();
                console.log("Writer liberado");
                return true;
            }
        } catch (error) {
            console.error("Error completo al marcar el número:", error);
            if (error.name) console.error("Nombre del error:", error.name);
            if (error.message) console.error("Mensaje del error:", error.message);
            if (error.stack) console.error("Stack del error:", error.stack);
            
            return false;
        }
    };

    // Función mejorada para colgar la llamada
    const hangUp = async (port) => {
        try {
            const isElectronEnv = window && window.process && window.process.type;
            
            if (isElectronEnv) {
                if (window.electronAPI && window.electronAPI.hangUpCall) {
                    return await window.electronAPI.hangUpCall(port);
                } else {
                    console.log("Simulando colgar llamada en Electron");
                    return true;
                }
            } else {
                const encoder = new TextEncoder();
                const writer = port.writable.getWriter();
                
                await writer.write(encoder.encode('+++'));
                await new Promise(resolve => setTimeout(resolve, 1000));
                
                await writer.write(encoder.encode('ATH\r\n'));
                await new Promise(resolve => setTimeout(resolve, 500));
                
                await writer.write(encoder.encode('AT+CHUP\r\n'));
                await new Promise(resolve => setTimeout(resolve, 500));
                
                await writer.write(encoder.encode('ATZ\r\n'));
                await new Promise(resolve => setTimeout(resolve, 1000));
                
                writer.releaseLock();
                return true;
            }
        } catch (error) {
            console.error('Error al colgar:', error);
            return false;
        }
    };

    // Función principal para realizar llamada
    const llamar = async (telf, IdResidente) => {
        if (isCallActive) {
            return;
        }

        try {
            console.log("Iniciando llamada a:", telf);
            setActivePhoneNumber(telf);
            
            if (isElectron()) {
                console.log("Realizando llamada en entorno Electron");
                
                if (window.electronAPI && window.electronAPI.makeCall) {
                    console.log("Usando API de Electron para llamadas");
                    const success = await window.electronAPI.makeCall(telf);
                    
                    if (success) {
                        console.log("Llamada iniciada con éxito mediante API de Electron");
                        handleSuccessfulCall(IdResidente);
                    } else {
                        console.error("Error en API de Electron para llamadas");
                        Swal.fire({
                            title: 'Error',
                            text: 'Error al realizar la llamada en la aplicación de escritorio.',
                            icon: 'error',
                            confirmButtonColor: '#FF3600'
                        });
                    }
                    return;
                } else {
                    console.log("No se encontró API de llamadas en Electron, usando implementación estándar");
                }
            }
            
            console.log("Inicializando módem para llamada");
            const port = await initializeModem();
            
            if (port) {
                console.log("Módem inicializado, marcando número:", telf);
                const success = await dialNumber(port, telf);
                
                if (success) {
                    console.log("Número marcado con éxito");
                    handleSuccessfulCall(IdResidente);
                } else {
                    console.error("Error al marcar el número");
                    Swal.fire({
                        title: 'Error',
                        text: 'Error al realizar la llamada. Verifica la conexión del módem.',
                        icon: 'error',
                        confirmButtonColor: '#FF3600'
                    });
                }
            } else {
                console.error("No se pudo inicializar el módem");
                Swal.fire({
                    title: 'Error',
                    text: 'Error al inicializar el módem. Verifica la conexión.',
                    icon: 'error',
                    confirmButtonColor: '#FF3600'
                });
            }
        } catch (error) {
            console.error("Error completo en la función llamar:", error);
            if (error.name) console.error("Nombre del error:", error.name);
            if (error.message) console.error("Mensaje del error:", error.message);
            if (error.stack) console.error("Stack del error:", error.stack);
            
            Swal.fire({
                title: 'Error',
                text: 'Error al iniciar la llamada. Intente nuevamente.',
                icon: 'error',
                confirmButtonColor: '#FF3600'
            });
        }
    };
    
    // Función para manejar una llamada exitosa
    const handleSuccessfulCall = (IdResidente) => {
        setIsCallActive(true);
        setCallDialogOpen(true);
        
        // Agregar el registro de la llamada
        GuardarRegistroLlamada(IdResidente);

        // Inicia el temporizador
        const interval = setInterval(() => {
            setCallDuration(prev => prev + 1);
        }, 1000);
        setCallInterval(interval);
        
        // Configurar el cierre automático después de 15 segundos
        const timeout = setTimeout(() => {
            endCall();
        }, 15000); // 15 segundos
        setAutoCloseTimeout(timeout);
    };

    // Función mejorada para terminar la llamada
    const endCall = async () => {
        try {
            if (isElectron()) {
                if (window.electronAPI && window.electronAPI.endCall) {
                    await window.electronAPI.endCall();
                    cleanupCallState();
                    return;
                }
            }
            
            let port = currentPort;
            if (!port || !port.readable || !port.writable) {
                port = await initializeModem();
            }
            
            if (port) {
                const success = await hangUp(port);
                
                cleanupCallState();
                
                if (!success) {
                    console.warn('No se pudo colgar la llamada correctamente, pero se limpió el estado de la llamada');
                }
            } else {
                throw new Error('No se pudo acceder al puerto');
            }
        } catch (error) {
            console.error('Error al finalizar la llamada:', error);
            Swal.fire({
                title: 'Error',
                text: 'Error al colgar la llamada. El sistema intentará limpiarse automáticamente.',
                icon: 'error',
                confirmButtonColor: '#FF3600'
            });
            
            cleanupCallState();
        }
    };

    // Función para limpiar todos los estados relacionados con la llamada
    const cleanupCallState = () => {
        // Limpiar el intervalo del temporizador
        if (callInterval) {
            clearInterval(callInterval);
            setCallInterval(null);
        }
        
        // Limpiar el timeout de cierre automático
        if (autoCloseTimeout) {
            clearTimeout(autoCloseTimeout);
            setAutoCloseTimeout(null);
        }
        
        // Reiniciar todos los estados de la llamada
        setIsCallActive(false);
        setCallDialogOpen(false);
        setCallDuration(0);
        setActivePhoneNumber('');
    };

    // Limpiar los estados cuando el componente se desmonte
    useEffect(() => {
        return () => {
            cleanupCallState();
            if (currentPort) {
                try {
                    const isElectronEnv = window && window.process && window.process.type;
                    
                    if (isElectronEnv) {
                        if (window.electronAPI && window.electronAPI.closeSerialPort) {
                            window.electronAPI.closeSerialPort(currentPort);
                        } else if (currentPort.close) {
                            currentPort.close();
                        }
                    } else {
                        if (currentPort.close) {
                            currentPort.close();
                        }
                    }
                } catch (e) {
                    console.error('Error al cerrar el puerto:', e);
                }
            }
        };
    }, []);

    const ReiniciarTabla = () => {
        setPermisoRenderVacio(false);
        setDatosFiltrados(rows);
        setIdTorre(0);
        setIdApto(0);
        setNombreTorre('');
        setNombreApto('');
    };

    const filtrarTorre = (NombreTorre) => {
        setPermisoRenderVacio(true);
        setDatosFiltrados(rows);
        console.log('filtro torre', NombreTorre);
        const filtro = NombreTorre;
        const datosFiltradoss = rows.filter((row) => {
            return row.t_nombre.toString().toLowerCase().includes(filtro.toLowerCase());
        });
        console.log(datosFiltradoss);
        setDatosFiltrados(datosFiltradoss);
    };

    const filtrarApto = (NombreApto) => {
        console.log('filtro apto', NombreApto);
        console.log(NombreTorre);
        const datosFiltradoss = rows.filter((row) => {
            return (
                row.a_numero.toString().toLowerCase().includes(NombreApto.toLowerCase()) &&
                row.t_nombre.toString().toLowerCase().includes(NombreTorre.toLowerCase())
            );
        });
        console.log(datosFiltradoss);
        setDatosFiltrados(datosFiltradoss);
    };

    const MostrarRegistro = () => {
        console.log('Obteniendo registro de llamadas');
        axios.get('http://localhost:3000/Api/RegistroLLamada')
        .then(function (response) {
            console.log(response.data);
            if (response.data.status === 1) { 
                let arr = [];
                for (let i = 0; i < response.data.data.length; i++) {
                    const item = response.data.data[i];
                    const obj = { 
                        Responsable: item.responsable, 
                        Apartamento: item.apartamento, 
                        Residente: item.inquilino,
                        Fecha: item.fecha
                    };
                    arr.push(obj);
                }
                console.log(arr);
                setDataTabla(arr);
                setModalView(true);
            }
        })
        .catch(function (error) {
            console.log(error);
        });
    };

    useEffect(() => {
        if (NombreTorre !== 0) {
            filtrarTorre(NombreTorre);
        }
    }, [NombreTorre]);

    useEffect(() => {
        if (NombreApto !== 0) {
            filtrarApto(NombreApto);
        }
    }, [NombreApto]);

    useEffect(() => {
        if (datosFiltrados.length > 0) {
            setRender(true);
        } else {
            if (PermisoRenderVacio) {
                setRender(true);
            } else {
                setcolumns(titulos);
                setrows(data);
                setDatosFiltrados(rows);
            }
        }
    }, [datosFiltrados]);

    useEffect(() => {
        const datosFiltrados = rows.filter((row) => {
            return (
                row.r_nombre.toString().toLowerCase().includes(filtro.toLowerCase()) ||
                row.r_apellido.toString().toLowerCase().includes(filtro.toLowerCase()) ||
                row.a_numero.toString().toLowerCase().includes(filtro.toLowerCase()) ||
                row.t_nombre.toString().toLowerCase().includes(filtro.toLowerCase())
            );
        });
        setDatosFiltrados(datosFiltrados);
    }, [filtro]);

    const handleFiltroChange = (event) => {
        setFiltro(event.target.value);
    };

    return (
        <>  
            {ModalView ? (
                <ModalJSX 
                    open={ModalView} 
                    setOpen={setModalView} 
                    view={<TablaRegistro titulo={'Listado de llamadas'} data={DataTabla}/>} 
                    titulo={''} 
                    maxWidth={true}
                />
            ) : ''}
            
            {Render ? (
                <div style={{ height: "100%", width: '100%', border: '2px solid #FF3600', borderRadius: '5px', padding: '15px 0' }}>
                    <Grid container spacing={0}>
                        <Grid item md={6}>
                            <TextField
                                label="Buscar"
                                value={filtro}
                                onChange={handleFiltroChange}
                                style={{ marginBottom: 20, marginLeft: 15 }}
                            />
                        </Grid>
                        <Grid item md={5}>
                            <div style={{display:'flex',justifyContent:'end',alignItems:'center'}}>
                                <Button variant="contained" color='success' onClick={MostrarRegistro}>
                                    Registro
                                </Button>
                            </div>
                        </Grid>
                        {/* <Grid item md={3}>
                            <div style={{display:'flex',justifyContent:'end',alignItems:'center'}}>
                                <Button variant="contained" color='error' onClick={ReiniciarTabla}>
                                    <RestartAltIcon/>reiniciar
                                </Button>
                            </div>
                        </Grid> */}
                    </Grid>

                    {/* Contenedor con scroll horizontal y vertical */}
                    <TableContainer 
                        component={Paper} 
                        sx={{ 
                            maxHeight: 440,
                            overflow: 'auto'  // Habilita scroll en ambas direcciones
                        }}
                    >
                        <Table sx={{ minWidth: 650 }} aria-label="simple table" stickyHeader>
                            <TableHead>
                                <TableRow>
                                    {titulos.map((child) => (
                                        <TableCell 
                                            key={child.headerName} 
                                            sx={{ fontWeight: 'bold' }} 
                                            style={{backgroundColor:'#FF3600',color:'white'}}
                                        >
                                            {child.headerName}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {datosFiltrados.length > 0 ? (
                                    datosFiltrados.map((fila) => (
                                        <TableRow key={fila.r_id} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                            <TableCell>{fila.r_nombre}</TableCell>
                                            <TableCell>{fila.r_apellido}</TableCell>
                                            <TableCell>{fila.a_numero}</TableCell>
                                            <TableCell>{fila.t_nombre}</TableCell>
                                            <TableCell>
                                                <div 
                                                    style={{
                                                        backgroundColor: isCallActive ? 'red' : 'green',
                                                        width:'20%',
                                                        display:'flex',
                                                        justifyContent:'center',
                                                        alignItems:'center',
                                                        borderRadius:'6px',
                                                        cursor:'pointer'
                                                    }} 
                                                    onClick={() => llamar(fila.r_telefono, fila.r_nombre+' '+fila.r_apellido)}
                                                >
                                                    <CallIcon style={{color:'white'}}/>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={titulos.length} align="center">
                                            <div style={{display:'flex',justifyContent:'center',alignItems:'center',width:'100%',margin:'50px'}}>
                                                <b>SIN DATOS</b>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Diálogo de llamada activa */}
                    <Dialog open={callDialogOpen} onClose={endCall}>
                        <DialogTitle>Llamada en Curso</DialogTitle>
                        <DialogContent>
                            <div style={{ padding: '20px', textAlign: 'center' }}>
                                <p>Llamada en curso con: {activePhoneNumber}</p>
                                <p style={{ fontSize: '24px', margin: '20px 0' }}>
                                    {formatDuration(callDuration)}
                                </p>
                                <p style={{ color: 'gray', fontSize: '12px' }}>
                                    La llamada se cerrará automáticamente después de 15 segundos
                                </p>
                            </div>
                        </DialogContent>
                        <DialogActions>
                            <Button 
                                variant="contained" 
                                color="error" 
                                onClick={endCall}
                                startIcon={<CallEndIcon />}
                            >
                                Terminar Llamada
                            </Button>
                        </DialogActions>
                    </Dialog>
                </div>
            ) : ''}
        </>
    );
};

export default Tabla;