export interface VentanaTextFormatter {
    plain(value: string): string;
    segments(value: string): readonly {
        text: string;
        color?: string | null;
    }[];
}
export declare const plainTextFormatter: VentanaTextFormatter;
