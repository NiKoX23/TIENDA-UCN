import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';

interface InputCLPProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'value' | 'onChange' | 'inputMode'> {
    value: string;
    onValueChange: (value: string) => void;
}

const agrupar = (digitos: string) => digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export default function InputCLP({ value, onValueChange, className, ...props }: InputCLPProps) {
    const input = useRef<HTMLInputElement>(null);
    const cursor = useRef<number | null>(null);

    useLayoutEffect(() => {
        if (cursor.current !== null) {
            input.current?.setSelectionRange(cursor.current, cursor.current);
            cursor.current = null;
        }
    }, [value]);

    return (
        <span className="relative block">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-[var(--text-soft)]">$</span>
            <input
                {...props}
                ref={input}
                type="text"
                inputMode="numeric"
                className={`${className ?? ''} !pl-8 tabular-nums`}
                value={agrupar(value)}
                onChange={(event) => {
                    const campo = event.currentTarget;
                    const texto = campo.value;
                    const posicion = campo.selectionStart ?? texto.length;
                    const digitos = texto.replace(/\D/g, '');
                    const aLaDerecha = texto.slice(posicion).replace(/\D/g, '').length;
                    const formateado = agrupar(digitos);
                    let siguienteCursor = formateado.length;
                    for (let faltan = aLaDerecha; faltan > 0 && siguienteCursor > 0;) {
                        siguienteCursor -= 1;
                        if (/\d/.test(formateado[siguienteCursor])) faltan -= 1;
                    }
                    if (digitos === value) {
                        campo.value = formateado;
                        if ((event.nativeEvent as InputEvent).inputType === 'deleteContentBackward' &&
                            formateado[siguienteCursor - 1] === '.') {
                            siguienteCursor -= 1;
                        }
                        campo.setSelectionRange(siguienteCursor, siguienteCursor);
                        return;
                    }
                    cursor.current = siguienteCursor;
                    onValueChange(digitos);
                }}
            />
        </span>
    );
}
