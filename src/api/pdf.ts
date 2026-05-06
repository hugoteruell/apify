import puppeteer from 'puppeteer';

/**
 * Render the print-optimized version of a results page to PDF using a
 * headless Chrome. The frontend exposes /results/{slug}/print which is the
 * same dashboard with collapsibles expanded, tabs flattened, and print
 * typography.
 */
export async function generatePDF(
    slug: string,
    opts: { frontendBaseUrl?: string } = {}
): Promise<Buffer> {
    const base = opts.frontendBaseUrl ?? process.env.FRONTEND_BASE_URL ?? 'http://localhost:3000';
    const url = `${base.replace(/\/$/, '')}/results/${encodeURIComponent(slug)}/print`;

    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    try {
        const page = await browser.newPage();
        await page.emulateMediaType('print');
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
        const pdf = await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm' },
        });
        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}
