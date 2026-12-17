export interface PasswordResetEmailParams {
  toEmail: string;
  recipientName: string;
  resetUrl: string;
  brandName: string;
}

export interface SendMailResult {
  delivered: boolean;
  provider: 'resend' | 'console-fallback';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendPasswordResetEmail(
  params: PasswordResetEmailParams,
): Promise<SendMailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? '';
  const mailFrom =
    process.env.MAIL_FROM?.trim() || `${params.brandName} <no-reply@oxanoble.id>`;

  if (apiKey.length > 10 && !apiKey.includes('ganti_dengan')) {
    const safeName = escapeHtml(params.recipientName);
    const safeBrand = escapeHtml(params.brandName);
    const safeUrl = escapeHtml(params.resetUrl);

    const html = `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #171512; max-width: 560px; margin: 0 auto; padding: 24px; background: #F6F4EF; border-radius: 16px;">
        <div style="background: #FFFFFF; border: 1px solid #E1DCD2; border-radius: 16px; padding: 28px;">
          <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #765331; margin: 0 0 8px 0;">${safeBrand} PIK 1 &amp; 2</p>
          <h1 style="font-size: 22px; margin: 0 0 14px 0; color: #171512;">Atur Ulang Kata Sandi Anda</h1>
          <p style="font-size: 16px; line-height: 1.6; color: #433D36; margin: 0 0 16px 0;">
            Halo ${safeName}, kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Klik tombol di bawah ini dalam waktu <strong>60 menit</strong>:
          </p>
          <p style="margin: 24px 0;">
            <a href="${safeUrl}" style="display: inline-block; padding: 14px 24px; border-radius: 9999px; background: #1F1C18; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 16px;">Buat Kata Sandi Baru</a>
          </p>
          <p style="font-size: 14px; line-height: 1.6; color: #625A50; margin: 0;">
            Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini. Akun Anda tetap aman.
          </p>
        </div>
      </div>
    `;

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mailFrom,
          to: [params.toEmail],
          subject: `Reset Kata Sandi — ${params.brandName}`,
          html,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        return { delivered: true, provider: 'resend' };
      }

      console.error(
        `[mailer] Resend API error HTTP ${response.status} untuk ${params.toEmail}`,
      );
    } catch (error) {
      console.error(
        '[mailer] Gagal mengirim email via Resend:',
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    console.info(
      `\n[OXA NOBLE DEV — RESET KATA SANDI]\nPenerima : ${params.recipientName} <${params.toEmail}>\nTautan   : ${params.resetUrl}\nBerlaku  : 60 menit\n`,
    );
  } else {
    console.warn(
      '[mailer] RESEND_API_KEY belum dikonfigurasi di produksi; email reset sandi tidak terkirim.',
    );
  }

  return { delivered: false, provider: 'console-fallback' };
}
