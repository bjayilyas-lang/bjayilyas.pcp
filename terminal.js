/* =========================================================
   TERMINAL INTERACTIF
========================================================= */

const terminalInput =
    document.getElementById("terminalInput");

const terminalOutput =
    document.getElementById("terminalOutput");


const commands = {

    help:
`Available commands:<br>
<br>
about     → about me<br>
skills    → show my skills<br>
network   → network status<br>
projects  → show projects<br>
contact   → contact information<br>
clear     → clear terminal`,

    about:
`> Ilyas Bjay<br>
> BTS SIO 2nd-year student (option SISR)<br>
> Passionate about infrastructure and cybersecurity.<br>`,

    skills:
`> Réseaux ......... TCP/IP, DHCP, DNS, VPN<br>
> Support ......... GLPI, AnyDesk<br>
> Administration .. Active Directory, Microsoft 365<br>
> Maintenance ..... installation, dépannage<br>`,

    network:
`> NETWORK STATUS: ONLINE<br>
> LATENCY: 12ms<br>
> PACKET LOSS: 0.1%<br>
> FIREWALL: ACTIVE<br>
> DNS: ONLINE<br>
> DHCP: ONLINE<br>`,

    projects:
`> 01 — Migration de GLPI<br>
> 02 — Création d'un formulaire<br>
> 03 — Analyse de l'existant<br>`,

    contact:
`> EMAIL: bjayilyas@gmail.com<br>
> GITHUB: github.com/bjayilyas-lang<br>`

};


terminalInput.addEventListener("keydown", e => {

    if(e.key !== "Enter") return;

    const command =
        terminalInput.value.trim().toLowerCase();

    if(!command) return;

    terminalOutput.innerHTML +=
        `<br><span style="color:#ff725c">visitor@portfolio:~$ ${command}</span><br>`;

    if(command === "clear"){

        terminalOutput.innerHTML = "";

    }

    else if(commands[command]){

        terminalOutput.innerHTML +=
            commands[command];

    }

    else{

        terminalOutput.innerHTML +=
            `Command not found: ${command}<br>
            Type <strong>help</strong> to see available commands.`;

    }

    terminalInput.value = "";

    document.querySelector(".terminal-body").scrollTop =
        document.querySelector(".terminal-body").scrollHeight;

});
