// frontend/js/auth.js

const API_URL = 'http://localhost:3000/api/v1/auth';

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault(); // Evitamos que la página se recargue
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const errorBox = document.getElementById('error-box');

    errorBox.style.display = 'none';

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (result.status === 'success') {
            // Guardamos el token JWT y los datos del usuario en la sesión del navegador
            localStorage.setItem('token', result.data.token);
            localStorage.setItem('user', JSON.stringify(result.data.user));
            
            alert('¡Inicio de sesión exitoso!');
            // Aquí redirigiremos al catálogo más adelante
        } else {
            errorBox.innerText = result.message;
            errorBox.style.display = 'block';
        }
    } catch (error) {
        errorBox.innerText = 'Error de conexión con el servidor.';
        errorBox.style.display = 'block';
    }
});

// Simulación de los clicks de Google y Facebook OAuth para interactuar con la API
document.getElementById('btn-google').addEventListener('click', () => handleSocialLogin('google'));
document.getElementById('btn-facebook').addEventListener('click', () => handleSocialLogin('facebook'));

async function handleSocialLogin(provider) {
    const errorBox = document.getElementById('error-box');
    errorBox.style.display = 'none';

    // Simulamos los datos que el SDK de Google/Facebook capturaría de la sesión
    const dummySocialUser = {
        email: `carlos.${provider}@gmail.com`,
        first_name: 'Carlos',
        last_name: 'Santana',
        provider: provider
    };

    try {
        const response = await fetch(`${API_URL}/oauth`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dummySocialUser)
        });

        const result = await response.json();

        if (result.status === 'success') {
            localStorage.setItem('token', result.data.token);
            localStorage.setItem('user', JSON.stringify(result.data.user));
            alert(`¡Conectado exitosamente mediante ${provider.toUpperCase()}!`);
        } else {
            errorBox.innerText = result.message;
            errorBox.style.display = 'block';
        }
    } catch (error) {
        errorBox.innerText = 'Error al conectar con el proveedor social.';
        errorBox.style.display = 'block';
    }
}