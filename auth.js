import { db, auth } from './firebase-config.js';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword,
    getIdTokenResult,
    GoogleAuthProvider,
    signInWithPopup,
    RecaptchaVerifier,
    signInWithPhoneNumber,
    signOut
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";

document.addEventListener('DOMContentLoaded', () => {
    // === UI MODAL LOGIC ===
    const btnOpenLogin = document.getElementById('btn-open-login');
    const btnOpenRegister = document.getElementById('btn-open-register');
    const modalLogin = document.getElementById('modal-login');
    const modalRegister = document.getElementById('modal-register');
    
    // Check if these buttons exist on the page before adding listeners
    if (btnOpenLogin) {
        btnOpenLogin.addEventListener('click', () => modalLogin.classList.add('active'));
    }
    if (btnOpenRegister) {
        btnOpenRegister.addEventListener('click', () => modalRegister.classList.add('active'));
    }

    document.getElementById('close-login')?.addEventListener('click', () => modalLogin.classList.remove('active'));
    document.getElementById('close-register')?.addEventListener('click', () => modalRegister.classList.remove('active'));

    // Close on overlay click
    window.addEventListener('click', (e) => {
        if (e.target === modalLogin) modalLogin.classList.remove('active');
        if (e.target === modalRegister) modalRegister.classList.remove('active');
    });

    // Toggle Admin / Volunteer Login
    const tglVol = document.getElementById('toggle-volunteer');
    const tglAdm = document.getElementById('toggle-admin');
    const formLogVol = document.getElementById('form-login-volunteer');
    const formLogAdm = document.getElementById('form-login-admin');
    const formLogPhone = document.getElementById('form-login-phone');
    const loginTitle = document.getElementById('login-title');
    
    if (tglVol && tglAdm) {
        tglVol.addEventListener('click', () => {
            tglVol.classList.add('active');
            tglAdm.classList.remove('active');
            formLogVol.style.display = 'block';
            formLogAdm.style.display = 'none';
            formLogPhone.style.display = 'none';
            loginTitle.textContent = 'Volunteer Login';
        });

        tglAdm.addEventListener('click', () => {
            tglAdm.classList.add('active');
            tglVol.classList.remove('active');
            formLogAdm.style.display = 'block';
            formLogVol.style.display = 'none';
            formLogPhone.style.display = 'none';
            loginTitle.textContent = 'Admin Login';
        });
    }

    // === AUTHENTICATION LOGIC ===

    // Standard Email Registration (Volunteer)
    const formReg = document.getElementById('form-register');
    if (formReg) {
        formReg.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('reg-email').value;
            const password = document.getElementById('reg-password').value;
            // Name and Age are part of the form but not required for simple auth. 
            // In a full app, we would save these to Firestore under a 'users' collection.
            try {
                await createUserWithEmailAndPassword(auth, email, password);
                alert("Volunteer Registration Successful!");
                window.location.href = "volunteer.html";
            } catch (err) {
                alert(err.message);
            }
        });
    }

    // Standard Email Login (Volunteer)
    const formLogVolSubmit = document.getElementById('form-login-volunteer');
    if (formLogVolSubmit) {
        formLogVolSubmit.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('log-email').value;
            const password = document.getElementById('log-password').value;
            try {
                await signInWithEmailAndPassword(auth, email, password);
                window.location.href = "volunteer.html";
            } catch (err) {
                alert(err.message);
            }
        });
    }

    // Google Auth Login/Register
    const provider = new GoogleAuthProvider();
    const handleGoogle = async () => {
        try {
            await signInWithPopup(auth, provider);
            window.location.href = "volunteer.html";
        } catch (err) {
            alert(err.message);
        }
    };
    document.getElementById('btn-log-google')?.addEventListener('click', handleGoogle);
    document.getElementById('btn-reg-google')?.addEventListener('click', handleGoogle);

    // Admin Login (Email + Password + Firebase claim check)
    const formLogAdmSubmit = document.getElementById('form-login-admin');
    if (formLogAdmSubmit) {
        formLogAdmSubmit.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('admin-email').value;
            const password = document.getElementById('admin-password').value;

            try {
                await signInWithEmailAndPassword(auth, email, password);

                const tokenResult = await getIdTokenResult(auth.currentUser, true);
                if (!tokenResult.claims.admin) {
                    await signOut(auth);
                    alert("Access denied. This account is not an admin.");
                    return;
                }

                window.location.href = "admin.html";
            } catch (err) {
                alert(err.message);
            }
        });
    }

    // Phone Auth Logic
    const btnPhoneStart = document.getElementById('btn-log-phone-start');
    if (btnPhoneStart) {
        btnPhoneStart.addEventListener('click', () => {
            formLogVol.style.display = 'none';
            formLogPhone.style.display = 'block';
            loginTitle.textContent = 'Phone Verification';
            setupRecaptcha();
        });
    }

    const setupRecaptcha = () => {
        if (!window.recaptchaVerifier) {
            window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                'size': 'normal',
            });
        }
    };

    document.getElementById('btn-send-code')?.addEventListener('click', async () => {
        const phoneNumber = document.getElementById('phone-number').value;
        const appVerifier = window.recaptchaVerifier;
        try {
            window.confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
            document.getElementById('code-verification-section').style.display = 'block';
            document.getElementById('btn-send-code').style.display = 'none';
            document.getElementById('recaptcha-container').style.display = 'none';
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('btn-verify-code')?.addEventListener('click', async () => {
        const code = document.getElementById('phone-otp').value;
        try {
            await window.confirmationResult.confirm(code);
            window.location.href = "volunteer.html";
        } catch (err) {
            alert("Invalid OTP");
        }
    });
});
