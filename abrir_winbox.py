import os
import sys


def open_winbox(ip, port, username, password):
    try:
        # Caminho para o winbox.exe
        winbox_path = r"C:\Users\sac\OneDrive\Livia\Área de Trabalho\Tel. Fichas.Ramais\winbox.exe"

        # Monta o comando para abrir o Winbox com os dados
        command = f'"{winbox_path}" {ip}:{port} user={username} password={password}'
        os.system(command)
    except Exception as e:
        print(f"Erro ao abrir Winbox: {e}")


if __name__ == "__main__":
    # Obtém os parâmetros passados na linha de comando
    ip = sys.argv[1]
    port = sys.argv[2]
    username = sys.argv[3]
    password = sys.argv[4]

    open_winbox(ip, port, username, password)
