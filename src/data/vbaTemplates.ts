/**
 * Simple, 100% pure 7-bit ASCII VBA module (BasitMulkTakip.bas).
 * Only contains the 6 buttons requested by the user:
 *  1) Yeni Mulk Ekle (ANA SAYFA)
 *  2) Odeme Gir (Mulk sayfasi)
 *  3) Senet Gir (Mulk sayfasi -> SENET TAKIP'e de ekler)
 *  4) Yeni Donem Ekle (12 aylik yeni donem satirlarini ayni sayfaya ekler)
 *  5) Mulku Bosalt (Eski kiraciyi ESKI KIRACILAR sayfasina tasir, mulku Bos yapar)
 *  6) Yazdir (Odeme detayi yazdirma onizlemesi)
 */

function toVbaTurkishExpr(text: string): string {
  const parts: string[] = [];
  let buf = '';
  const flush = () => {
    if (buf.length > 0) {
      parts.push(`"${buf.replace(/"/g, '""')}"`);
      buf = '';
    }
  };
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 127) {
      buf += text[i];
    } else {
      flush();
      parts.push(`ChrW(${code})`);
    }
  }
  flush();
  return parts.length > 0 ? parts.join(' & ') : '""';
}

const S_ANA = toVbaTurkishExpr('ANA SAYFA');
const S_SNT = toVbaTurkishExpr('SENET TAKİP');
const S_ESK = toVbaTurkishExpr('ESKİ KİRACILAR');
const L_BOS = toVbaTurkishExpr('Boş');
const L_DOLU = toVbaTurkishExpr('Dolu');
const L_BEKLIYOR = toVbaTurkishExpr('Bekliyor');
const L_ODENDI = toVbaTurkishExpr('Ödendi');
const L_KISMI = toVbaTurkishExpr('Kısmi');

export const SIMPLE_VBA_FILENAME = 'BasitMulkTakip.bas';

export const SIMPLE_VBA_CODE = `Attribute VB_Name = "BasitMulkTakip"
Option Explicit

' ==============================================================================
' BASIT MULK, KIRA VE SENET TAKIP - EXCEL MAKROSU (TAMAMEN ASCII-GUVENLI)
' Kurulum: Alt+F11 -> File -> Import File -> BasitMulkTakip.bas
' Ardindan: Alt+F8 -> ButonlariOlustur -> Calistir
' (Makro kullanmasaniz bile tum sayfalar ve linkler elle calisir!)
' ==============================================================================

Private Function SayfaBul(ByVal ad As String) As Worksheet
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Worksheets(ad)
    On Error GoTo 0
    Set SayfaBul = ws
End Function

Private Function SayiOku(ByVal v As Variant) As Double
    If IsNumeric(v) Then
        SayiOku = CDbl(v)
    Else
        SayiOku = Val(Replace(Trim(CStr(v)), ",", "."))
    End If
End Function

Private Function AktifMulkSayfasiMi(ws As Worksheet) As Boolean
    If ws Is Nothing Then Exit Function
    If ws.Name = ${S_ANA} Or ws.Name = ${S_SNT} Or ws.Name = ${S_ESK} Then
        AktifMulkSayfasiMi = False
    Else
        AktifMulkSayfasiMi = True
    End If
End Function

Private Function BaslikSatiriBul(ws As Worksheet, ByVal aranan As String) As Long
    Dim r As Long
    For r = 1 To 500
        If InStr(1, CStr(ws.Cells(r, 1).Value), aranan, vbTextCompare) > 0 Then
            BaslikSatiriBul = r
            Exit Function
        End If
    Next r
    BaslikSatiriBul = 0
End Function

Private Sub ButonCiz(ws As Worksheet, ByVal adi As String, ByVal yazi As String, ByVal lPos As Double, ByVal tPos As Double, ByVal w As Double, ByVal h As Double, ByVal makro As String, ByVal arkaRenk As Long, ByVal yaziRenk As Long)
    Dim shp As Shape
    Set shp = ws.Shapes.AddShape(msoShapeRoundedRectangle, lPos, tPos, w, h)
    shp.Name = adi
    shp.Fill.ForeColor.RGB = arkaRenk
    shp.Line.ForeColor.RGB = arkaRenk
    shp.TextFrame2.TextRange.Text = yazi
    shp.TextFrame2.TextRange.Font.Name = "Calibri"
    shp.TextFrame2.TextRange.Font.Size = 9.5
    shp.TextFrame2.TextRange.Font.Bold = msoTrue
    shp.TextFrame2.TextRange.Font.Fill.ForeColor.RGB = yaziRenk
    shp.TextFrame2.VerticalAnchor = msoAnchorMiddle
    shp.TextFrame2.TextRange.ParagraphFormat.Alignment = msoAlignCenter
    shp.OnAction = makro
End Sub

Public Sub ButonlariOlustur()
    Dim ws As Worksheet, i As Long
    Application.ScreenUpdating = False
    For Each ws In ThisWorkbook.Worksheets
        For i = ws.Shapes.Count To 1 Step -1
            If Left(ws.Shapes(i).Name, 4) = "BTN_" Then ws.Shapes(i).Delete
        Next i
        If ws.Name = ${S_ANA} Then
            ws.Rows("3").RowHeight = 28
            Call ButonCiz(ws, "BTN_NEW", "+ Yeni Mulk Ekle", ws.Range("E3").Left, ws.Range("E3").Top + 2, 130, 23, "YeniMulkEkle", RGB(15, 23, 42), RGB(255, 255, 255))
            Call ButonCiz(ws, "BTN_PRT", "Listeyi Yazdir", ws.Range("G3").Left, ws.Range("G3").Top + 2, 110, 23, "OdemeDetayiYazdir", RGB(71, 85, 105), RGB(255, 255, 255))
        ElseIf AktifMulkSayfasiMi(ws) Then
            ws.Rows("2").RowHeight = 28
            Call ButonCiz(ws, "BTN_PAY", "+ Odeme Gir", ws.Range("C2").Left, ws.Range("C2").Top + 2, 95, 23, "OdemeGir", RGB(22, 101, 52), RGB(255, 255, 255))
            Call ButonCiz(ws, "BTN_SNT", "+ Senet Gir", ws.Range("D2").Left, ws.Range("D2").Top + 2, 95, 23, "SenetGir", RGB(30, 64, 175), RGB(255, 255, 255))
            Call ButonCiz(ws, "BTN_DON", "+ Yeni Donem", ws.Range("E2").Left, ws.Range("E2").Top + 2, 105, 23, "YeniDonemEkle", RGB(15, 23, 42), RGB(255, 255, 255))
            Call ButonCiz(ws, "BTN_PRT", "Yazdir", ws.Range("F2").Left, ws.Range("F2").Top + 2, 78, 23, "OdemeDetayiYazdir", RGB(71, 85, 105), RGB(255, 255, 255))
            Call ButonCiz(ws, "BTN_BOS", "Mulku Bosalt", ws.Range("G2").Left, ws.Range("G2").Top + 2, 105, 23, "MulkuBosalt", RGB(185, 28, 28), RGB(255, 255, 255))
        ElseIf ws.Name = ${S_SNT} Then
            ws.Rows("2").RowHeight = 28
            Call ButonCiz(ws, "BTN_PRT", "Yazdir", ws.Range("G2").Left, ws.Range("G2").Top + 2, 90, 23, "OdemeDetayiYazdir", RGB(71, 85, 105), RGB(255, 255, 255))
        End If
    Next ws
    Application.ScreenUpdating = True
    MsgBox "Tum basit butonlar eklendi! Artik tek tikla kullanabilirsiniz.", vbInformation, "MulkYonet"
End Sub

Public Sub OdemeGir()
    Dim ws As Worksheet, bas As Long, son As Long, r As Long
    Dim tutar As Double, kalan As Double, yontem As String, notMetni As String, satirAl As Double, odenecek As Double
    Set ws = ActiveSheet
    If Not AktifMulkSayfasiMi(ws) Then
        MsgBox "Lutfen once bir mulk sayfasini acin.", vbExclamation, "MulkYonet"
        Exit Sub
    End If
    bas = BaslikSatiriBul(ws, "KIRA ODEMELERI")
    If bas = 0 Then bas = BaslikSatiriBul(ws, "K")
    If bas = 0 Then Exit Sub
    tutar = Val(Replace(InputBox("Alinan Odeme Tutari (TL):", "Odeme Gir", ""), ",", "."))
    If tutar <= 0 Then Exit Sub
    yontem = InputBox("Odeme Turu (Nakit / Banka / Senet):", "Odeme Gir", "Banka / EFT")
    notMetni = InputBox("Kisa Not (istege bagli):", "Odeme Gir", "")
    son = bas + 2
    kalan = tutar
    For r = bas + 2 To bas + 200
        If Trim(CStr(ws.Cells(r, 1).Value)) = "" And Trim(CStr(ws.Cells(r, 3).Value)) = "" Then
            son = r
            Exit For
        End If
        If InStr(1, CStr(ws.Cells(r, 1).Value), "SENET", vbTextCompare) > 0 Then Exit For
        satirAl = SayiOku(ws.Cells(r, 3).Value) - SayiOku(ws.Cells(r, 4).Value)
        If satirAl > 0.01 And kalan > 0.01 Then
            If kalan < satirAl Then odenecek = kalan Else odenecek = satirAl
            ws.Cells(r, 4).Value = SayiOku(ws.Cells(r, 4).Value) + odenecek
            ws.Cells(r, 6).Value = yontem
            ws.Cells(r, 7).Value = Date
            If notMetni <> "" Then ws.Cells(r, 9).Value = notMetni
            kalan = Round(kalan - odenecek, 2)
        End If
    Next r
    If kalan > 0.01 Then
        ws.Cells(son, 1).Value = "Ek Odeme"
        ws.Cells(son, 2).Value = Date
        ws.Cells(son, 3).Value = kalan
        ws.Cells(son, 4).Value = kalan
        ws.Cells(son, 5).Formula = "=C" & son & "-D" & son
        ws.Cells(son, 6).Value = yontem
        ws.Cells(son, 7).Value = Date
        ws.Cells(son, 8).Value = ${L_ODENDI}
        ws.Cells(son, 9).Value = notMetni
    End If
    MsgBox Format(tutar, "#,##0") & " TL odeme islendi.", vbInformation, "MulkYonet"
End Sub

Public Sub SenetGir()
    Dim ws As Worksheet, sSnt As Worksheet, r As Long, sr As Long
    Dim seri As String, vade As String, tutar As Double, aciklama As String, kiraci As String
    Set ws = ActiveSheet
    If Not AktifMulkSayfasiMi(ws) Then
        MsgBox "Lutfen once bir mulk sayfasini acin.", vbExclamation, "MulkYonet"
        Exit Sub
    End If
    seri = Trim(InputBox("Senet Seri No:", "Senet Gir", "SN-"))
    If seri = "" Then Exit Sub
    vade = Trim(InputBox("Vade Tarihi (GG.AA.YYYY):", "Senet Gir", Format(DateAdd("m", 1, Date), "dd.mm.yyyy")))
    tutar = Val(Replace(InputBox("Senet Tutari (TL):", "Senet Gir", ""), ",", "."))
    If tutar <= 0 Then Exit Sub
    aciklama = InputBox("Not / Aciklama:", "Senet Gir", "")
    kiraci = Trim(CStr(ws.Range("B5").Value))
    Set sSnt = SayfaBul(${S_SNT})
    If Not sSnt Is Nothing Then
        sr = sSnt.Cells(sSnt.Rows.Count, 1).End(xlUp).Row + 1
        If sr < 6 Then sr = 6
        sSnt.Cells(sr, 1).Value = ws.Name
        sSnt.Cells(sr, 2).Value = kiraci
        sSnt.Cells(sr, 3).Value = seri
        sSnt.Cells(sr, 4).Value = Date
        sSnt.Cells(sr, 5).Value = vade
        sSnt.Cells(sr, 6).Value = tutar
        sSnt.Cells(sr, 7).Value = ${L_BEKLIYOR}
        sSnt.Cells(sr, 8).Value = aciklama
    End If
    r = BaslikSatiriBul(ws, "SENET")
    If r > 0 Then
        r = r + 2
        Do While Trim(CStr(ws.Cells(r, 1).Value)) <> "" And r < 500
            If InStr(1, CStr(ws.Cells(r, 1).Value), "DEM", vbTextCompare) > 0 Then Exit Do
            r = r + 1
        Loop
        ws.Cells(r, 1).Value = seri
        ws.Cells(r, 2).Value = Date
        ws.Cells(r, 3).Value = vade
        ws.Cells(r, 4).Value = tutar
        ws.Cells(r, 5).Value = ${L_BEKLIYOR}
        ws.Cells(r, 6).Value = aciklama
    End If
    MsgBox "Senet hem bu mulke hem de SENET TAKIP sayfasina eklendi!", vbInformation, "MulkYonet"
End Sub

Public Sub YeniDonemEkle()
    Dim ws As Worksheet, bas As Long, ekleSatir As Long, i As Long
    Dim yil As Long, kira As Double
    Set ws = ActiveSheet
    If Not AktifMulkSayfasiMi(ws) Then
        MsgBox "Lutfen once bir mulk sayfasini acin.", vbExclamation, "MulkYonet"
        Exit Sub
    End If
    yil = CLng(Val(InputBox("Yeni Donem Yili:", "Yeni Donem Ekle", CStr(Year(Date) + 1))))
    If yil < 2000 Then Exit Sub
    kira = Val(Replace(InputBox("Aylik Kira Tutari (TL):", "Yeni Donem Ekle", CStr(SayiOku(ws.Range("F6").Value))), ",", "."))
    If kira <= 0 Then Exit Sub
    bas = BaslikSatiriBul(ws, "KIRA")
    If bas = 0 Then Exit Sub
    ekleSatir = bas + 2
    Do While Trim(CStr(ws.Cells(ekleSatir, 1).Value)) <> "" And ekleSatir < 500
        ekleSatir = ekleSatir + 1
    Loop
    For i = 1 To 12
        ws.Rows(ekleSatir).Insert Shift:=xlDown
        ws.Cells(ekleSatir, 1).Value = Format(DateSerial(yil, i, 1), "mmmm yyyy")
        ws.Cells(ekleSatir, 2).Value = Format(DateSerial(yil, i, 5), "dd.mm.yyyy")
        ws.Cells(ekleSatir, 3).Value = kira
        ws.Cells(ekleSatir, 4).Value = 0
        ws.Cells(ekleSatir, 5).Formula = "=C" & ekleSatir & "-D" & ekleSatir
        ws.Cells(ekleSatir, 8).Formula = "=IF(C" & ekleSatir & "=0,""""," & "IF(E" & ekleSatir & "<=0," & ${L_ODENDI} & ",IF(D" & ekleSatir & ">0," & ${L_KISMI} & "," & ${L_BEKLIYOR} & ")))"
        ekleSatir = ekleSatir + 1
    Next i
    MsgBox yil & " yili icin 12 aylik yeni donem satirlari eklendi.", vbInformation, "MulkYonet"
End Sub

Public Sub MulkuBosalt()
    Dim ws As Worksheet, sEsk As Worksheet, sAna As Worksheet
    Dim kiraci As String, tel As String, giris As String, cikis As String, notMetni As String
    Dim odenen As Double, kalan As Double, er As Long, ar As Long
    Set ws = ActiveSheet
    If Not AktifMulkSayfasiMi(ws) Then Exit Sub
    kiraci = Trim(CStr(ws.Range("B5").Value))
    If kiraci = "" Then
        MsgBox "Bu mulk zaten bos gorunuyor.", vbInformation, "MulkYonet"
        Exit Sub
    End If
    If MsgBox(ws.Name & " - " & kiraci & " cikisi yapilip ESKI KIRACILAR sayfasina aktarilsin mi?", vbYesNo + vbQuestion, "Mulku Bosalt") <> vbYes Then Exit Sub
    cikis = InputBox("Cikis Tarihi (GG.AA.YYYY):", "Mulku Bosalt", Format(Date, "dd.mm.yyyy"))
    notMetni = InputBox("Tahliye Notu (orn. depozito iade edildi):", "Mulku Bosalt", "")
    tel = CStr(ws.Range("B6").Value)
    giris = CStr(ws.Range("F4").Value)
    odenen = SayiOku(ws.Range("F10").Value)
    kalan = SayiOku(ws.Range("F11").Value)
    Set sEsk = SayfaBul(${S_ESK})
    If Not sEsk Is Nothing Then
        er = sEsk.Cells(sEsk.Rows.Count, 1).End(xlUp).Row + 1
        If er < 5 Then er = 5
        sEsk.Cells(er, 1).Value = ws.Name
        sEsk.Cells(er, 2).Value = kiraci
        sEsk.Cells(er, 3).Value = tel
        sEsk.Cells(er, 4).Value = giris
        sEsk.Cells(er, 5).Value = cikis
        sEsk.Cells(er, 6).Value = odenen
        sEsk.Cells(er, 7).Value = kalan
        sEsk.Cells(er, 8).Value = notMetni
    End If
    ws.Range("B4").Value = ${L_BOS}
    ws.Range("B5:B7").ClearContents
    ws.Range("F4:F7").ClearContents
    Set sAna = SayfaBul(${S_ANA})
    If Not sAna Is Nothing Then
        For ar = 5 To sAna.Cells(sAna.Rows.Count, 1).End(xlUp).Row
            If Trim(CStr(sAna.Cells(ar, 1).Value)) = ws.Name Then
                sAna.Cells(ar, 2).Value = ""
                sAna.Cells(ar, 3).Value = ""
                sAna.Cells(ar, 4).Value = "-"
                sAna.Cells(ar, 5).Value = 0
                sAna.Cells(ar, 6).Value = 0
                sAna.Cells(ar, 7).Value = 0
                sAna.Cells(ar, 8).Value = ${L_BOS}
                Exit For
            End If
        Next ar
        sAna.Activate
    End If
    MsgBox kiraci & " ESKI KIRACILAR sayfasina aktarildi. " & ws.Name & " artik Bos.", vbInformation, "MulkYonet"
End Sub

Public Sub OdemeDetayiYazdir()
    With ActiveSheet.PageSetup
        .Orientation = xlPortrait
        .Zoom = False
        .FitToPagesWide = 1
        .FitToPagesTall = False
    End With
    ActiveSheet.PrintPreview
End Sub

Public Sub YeniMulkEkle()
    Dim sAna As Worksheet, yeni As Worksheet, ad As String, ar As Long
    ad = Trim(InputBox("Yeni Mulk Adi (orn. Daire 004):", "Yeni Mulk Ekle", ""))
    If ad = "" Then Exit Sub
    If Not SayfaBul(ad) Is Nothing Then
        MsgBox "Bu isimde bir sayfa zaten var.", vbExclamation, "MulkYonet"
        Exit Sub
    End If
    Set yeni = ThisWorkbook.Worksheets.Add(After:=ThisWorkbook.Worksheets(ThisWorkbook.Worksheets.Count))
    yeni.Name = ad
    yeni.Range("A1").Value = ad
    yeni.Range("A2").Value = "<- Ana Sayfa"
    yeni.Hyperlinks.Add Anchor:=yeni.Range("A2"), Address:="", SubAddress:="'" & ${S_ANA} & "'!A1", TextToDisplay:="<- Ana Sayfa"
    yeni.Range("A4").Value = "Durum": yeni.Range("B4").Value = ${L_BOS}
    yeni.Range("A5").Value = "Kiraci Adi"
    yeni.Range("A6").Value = "Telefon"
    yeni.Range("A7").Value = "T.C. / Vergi No"
    yeni.Range("E4").Value = "Baslangic"
    yeni.Range("E5").Value = "Bitis"
    yeni.Range("E6").Value = "Aylik Kira"
    yeni.Range("E7").Value = "Depozito"
    yeni.Range("A13").Value = "KIRA ODEMELERI (YAPILAN VE BEKLEYEN)"
    yeni.Range("A14:I14").Value = Array("Donem", "Son Tarih", "Kira Tutari", "Odenen", "Kalan", "Odeme Turu", "Odeme Tarihi", "Durum", "Not")
    Set sAna = SayfaBul(${S_ANA})
    If Not sAna Is Nothing Then
        ar = sAna.Cells(sAna.Rows.Count, 1).End(xlUp).Row + 1
        If ar < 5 Then ar = 5
        sAna.Hyperlinks.Add Anchor:=sAna.Cells(ar, 1), Address:="", SubAddress:="'" & ad & "'!A1", TextToDisplay:=ad
        sAna.Cells(ar, 8).Value = ${L_BOS}
    End If
    Call ButonlariOlustur
    yeni.Activate
    MsgBox ad & " olusturuldu ve Ana Sayfaya eklendi.", vbInformation, "MulkYonet"
End Sub
`;

// Re-export helpers expected nowhere else, keeping module minimal
export { toVbaTurkishExpr };
