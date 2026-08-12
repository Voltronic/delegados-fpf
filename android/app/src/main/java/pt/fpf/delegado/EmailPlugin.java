package pt.fpf.delegado;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.util.ArrayList;

/**
 * Abre a app de email já instalada no telemóvel, com destinatário, assunto, corpo e anexos
 * pré-preenchidos — nunca envia nada sozinho, nunca fala com servidor nenhum (regra: custo zero,
 * tudo no dispositivo). Existe só porque o `@capacitor/share` já usado na app não suporta
 * destinatário (`Intent.EXTRA_EMAIL`) — os anexos seguem exatamente o mesmo mecanismo que esse
 * plugin já usa (FileProvider, mesma autoridade declarada no `AndroidManifest.xml`).
 */
@CapacitorPlugin(name = "Email")
public class EmailPlugin extends Plugin {
    @PluginMethod
    public void enviar(PluginCall call) {
        // Destinatário opcional — sem ele, o campo "Para" fica em branco na app de email, para o
        // delegado escolher (ex.: enviar o BOJ a si próprio ou a quem entender, sem endereço fixo).
        String destinatario = call.getString("destinatario", "");
        String assunto = call.getString("assunto", "");
        String corpo = call.getString("corpo", "");
        JSArray anexosArray = call.getArray("anexos");

        ArrayList<Uri> uris = new ArrayList<>();
        try {
            if (anexosArray != null) {
                for (Object caminho : anexosArray.toList()) {
                    String path = String.valueOf(caminho);
                    File ficheiro = new File(Uri.parse(path).getPath());
                    Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", ficheiro);
                    uris.add(uri);
                }
            }
        } catch (Exception e) {
            call.reject("Não foi possível preparar os anexos", e);
            return;
        }

        Intent intent = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
        intent.setType("message/rfc822");
        if (!destinatario.isEmpty()) {
            intent.putExtra(Intent.EXTRA_EMAIL, new String[]{ destinatario });
        }
        intent.putExtra(Intent.EXTRA_SUBJECT, assunto);
        intent.putExtra(Intent.EXTRA_TEXT, corpo);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        if (uris.size() == 1) {
            intent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
        } else if (uris.size() > 1) {
            intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        }

        getActivity().startActivity(Intent.createChooser(intent, "Enviar por email"));
        call.resolve();
    }
}
